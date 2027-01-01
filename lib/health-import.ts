/**
 * Apple Health → Bitácora.
 *
 * Two input formats land in the same place:
 *  - Health Auto Export (REST API automation, JSON v2): `{ data: { metrics: [...], workouts: [...] } }`
 *  - Our own format, for the future native app: `{ samples: [...], workouts: [...] }`
 *
 * Every reading becomes one generic `HealthSample` (metric + value + unit + time + source).
 * The daily summary (`daily_logs`) is rebuilt from the stored samples of each touched day,
 * never from one batch alone, because a batch can carry only part of a day.
 */
import { formatInZone } from "./dates";
import { normalizeWorkout, parseIngest } from "./merge";
import { parseFlexibleDateTime } from "./parse-qty";
import { inferIndoor, inferSport, round2 } from "./sports";
import type { DailyLog, Workout } from "./types";
import { nid } from "./utils";

export type HealthOrigin = "health_auto_export" | "app";

export type HealthSample = {
  metric: string;
  /** ISO-8601 UTC */
  start: string;
  end?: string;
  /** Calendar day in America/Santo_Domingo */
  day: string;
  value?: number;
  unit: string;
  source: string;
  origin: HealthOrigin;
  extra?: Record<string, unknown>;
};

export type HealthImportRecord = {
  origin: HealthOrigin;
  samples: number;
  workouts: number;
  days: string[];
  warnings: string[];
};

export type ParsedHealthImport = {
  origin: HealthOrigin;
  samples: HealthSample[];
  workouts: Workout[];
  warnings: string[];
};

const MAX_SAMPLES = 20_000;

export function sampleKey(s: Pick<HealthSample, "metric" | "start" | "source">): string {
  return `${s.metric}|${s.start}|${s.source}`;
}

/** Keeps the last sample per key, so one batch never hits the same row twice. */
export function dedupeSamples(samples: HealthSample[]): HealthSample[] {
  const byKey = new Map<string, HealthSample>();
  for (const s of samples) byKey.set(sampleKey(s), s);
  return [...byKey.values()];
}

/** Health Auto Export dates: "2024-02-06 14:30:00 -0800". Falls back to ISO and friends. */
export function parseHaeDate(value: unknown): string | undefined {
  if (value == null || value === "") return undefined;
  const s = String(value).trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?\s*([+-])(\d{2}):?(\d{2})$/);
  if (m) {
    const d = new Date(`${m[1]}T${m[2]}:${m[3]}:${m[4] ?? "00"}${m[5]}${m[6]}:${m[7]}`);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  return parseFlexibleDateTime(s);
}

function num(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

function obj(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** `{ qty, units }` objects from Health Auto Export workouts. */
function qtyOf(value: unknown): { qty?: number; units: string } {
  const o = obj(value);
  if (!o) return { qty: num(value), units: "" };
  return { qty: num(o.qty), units: String(o.units ?? "") };
}

const SKIP_KEYS = new Set(["date", "start", "end", "startDate", "endDate", "qty", "source", "units"]);

function extraFields(point: Record<string, unknown>): Record<string, unknown> | undefined {
  const extra: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(point)) {
    if (SKIP_KEYS.has(k) || v == null || v === "") continue;
    extra[k] = v;
  }
  return Object.keys(extra).length ? extra : undefined;
}

function haeMetricSample(name: string, units: string, point: Record<string, unknown>): HealthSample | undefined {
  const source = String(point.source ?? "").slice(0, 200);
  let value: number | undefined;
  let start = parseHaeDate(point.date) ?? parseHaeDate(point.start) ?? parseHaeDate(point.startDate);
  let end = parseHaeDate(point.end) ?? parseHaeDate(point.endDate);
  let dayFrom: string | undefined;

  if (name === "blood_pressure") {
    value = num(point.systolic);
  } else if (name === "heart_rate") {
    value = num(point.Avg) ?? num(point.avg) ?? num(point.qty);
  } else if (name === "sleep_analysis") {
    if (point.totalSleep != null || point.asleep != null || point.inBed != null) {
      // Summarized night. Count it for the day he woke up.
      value = num(point.totalSleep) ?? num(point.asleep) ?? num(point.inBed);
      const sleepEnd = parseHaeDate(point.sleepEnd) ?? parseHaeDate(point.inBedEnd);
      end = sleepEnd ?? end;
      dayFrom = sleepEnd;
      start = start ?? parseHaeDate(point.sleepStart) ?? parseHaeDate(point.inBedStart);
    } else {
      value = num(point.qty);
      start = parseHaeDate(point.start) ?? parseHaeDate(point.startDate) ?? start;
      dayFrom = end;
    }
  } else {
    value = num(point.qty);
  }

  if (!start) return undefined;
  const extra = extraFields(point);
  if (value == null && !extra) return undefined;
  return {
    metric: name,
    start,
    end,
    day: formatInZone(new Date(dayFrom ?? start)),
    value,
    unit: units,
    source,
    origin: "health_auto_export",
    extra,
  };
}

function distanceKm(value: unknown): number | undefined {
  const { qty, units } = qtyOf(value);
  if (qty == null) return undefined;
  const u = units.toLowerCase();
  if (u === "mi") return round2(qty * 1.609344);
  if (u === "m") return round2(qty / 1000);
  if (u === "yd") return round2(qty * 0.0009144);
  return round2(qty);
}

function energyKcal(value: unknown): number | undefined {
  const { qty, units } = qtyOf(value);
  if (qty == null) return undefined;
  return Math.round(units.toLowerCase() === "kj" ? qty / 4.184 : qty);
}

function haeWorkout(raw: Record<string, unknown>): Workout | undefined {
  const start = parseHaeDate(raw.start);
  const type = String(raw.name ?? "").trim();
  if (!start || !type) return undefined;
  const seconds = num(raw.duration);
  const hr = obj(raw.heartRate);
  const avgHr = qtyOf(hr?.avg).qty ?? qtyOf(raw.avgHeartRate).qty;
  const maxHr = qtyOf(hr?.max).qty ?? qtyOf(raw.maxHeartRate).qty;
  const sport = inferSport(type);
  const location = String(raw.location ?? "");
  const indoor =
    typeof raw.isIndoor === "boolean"
      ? raw.isIndoor
      : location
        ? location === "Indoor" || location === "Pool"
        : inferIndoor(type, sport);
  return normalizeWorkout({
    id: nid("wo"),
    date: formatInZone(new Date(start)),
    sport,
    type,
    durationMin: seconds != null ? round2(seconds / 60) : undefined,
    avgHr: avgHr != null ? Math.round(avgHr) : undefined,
    maxHr: maxHr != null ? Math.round(maxHr) : undefined,
    distanceKm: distanceKm(raw.distance),
    activeKcal: energyKcal(raw.activeEnergyBurned),
    indoor,
    start,
    source: "apple_health",
    externalId: raw.id != null && raw.id !== "" ? String(raw.id) : `hk:${start}`,
  });
}

export function parseHealthAutoExport(payload: unknown): ParsedHealthImport {
  const warnings: string[] = [];
  const root = obj(payload);
  const data = obj(root?.data) ?? root ?? {};
  const samples: HealthSample[] = [];

  for (const m of list(data.metrics)) {
    const metric = obj(m);
    const name = String(metric?.name ?? "").trim();
    if (!metric || !name) {
      warnings.push("métrica sin nombre ignorada");
      continue;
    }
    const units = String(metric.units ?? "");
    let skipped = 0;
    for (const p of list(metric.data)) {
      const point = obj(p);
      const sample = point ? haeMetricSample(name, units, point) : undefined;
      if (sample) samples.push(sample);
      else skipped++;
    }
    if (skipped) warnings.push(`${name}: ${skipped} lecturas sin fecha o valor`);
  }

  const workouts: Workout[] = [];
  list(data.workouts).forEach((w, i) => {
    const raw = obj(w);
    const parsed = raw ? haeWorkout(raw) : undefined;
    if (parsed) workouts.push(parsed);
    else warnings.push(`workout[${i}] ignorado: falta nombre o inicio`);
  });

  return { origin: "health_auto_export", samples, workouts, warnings };
}

/**
 * Our own format (future native app):
 * `{ samples: [{ metric, value, unit, start, end?, source?, extra? }], workouts?: [...] }`
 * Workouts use the same shape the Shortcut already sends to /api/ingest.
 */
export function parseNativeImport(payload: unknown): ParsedHealthImport {
  const warnings: string[] = [];
  const root = obj(payload) ?? {};
  const samples: HealthSample[] = [];
  list(root.samples).forEach((s, i) => {
    const raw = obj(s);
    const metric = String(raw?.metric ?? "").trim();
    const start = parseHaeDate(raw?.start);
    const value = num(raw?.value);
    const extra = obj(raw?.extra);
    if (!raw || !metric || !start || (value == null && !extra)) {
      warnings.push(`sample[${i}] ignorado: falta métrica, inicio o valor`);
      return;
    }
    const end = parseHaeDate(raw.end);
    samples.push({
      metric,
      start,
      end,
      day: formatInZone(new Date(metric === "sleep_analysis" && end ? end : start)),
      value,
      unit: String(raw.unit ?? ""),
      source: String(raw.source ?? "").slice(0, 200),
      origin: "app",
      extra,
    });
  });
  const workouts = root.workouts != null ? parseIngest({ workouts: root.workouts }).workouts : [];
  return { origin: "app", samples, workouts, warnings };
}

export function parseHealthImport(payload: unknown): ParsedHealthImport {
  const root = obj(payload);
  if (root && Array.isArray(root.samples)) return parseNativeImport(root);
  const parsed = parseHealthAutoExport(payload);
  if (parsed.samples.length > MAX_SAMPLES) {
    parsed.warnings.push(`demasiadas lecturas (${parsed.samples.length}); se guardan las primeras ${MAX_SAMPLES}`);
    parsed.samples = parsed.samples.slice(0, MAX_SAMPLES);
  }
  return parsed;
}

// ---------- Daily summary ----------

const METRIC = {
  steps: ["step_count"],
  activeEnergy: ["active_energy"],
  restingHr: ["resting_heart_rate"],
  hrv: ["heart_rate_variability"],
  sleep: ["sleep_analysis"],
  weight: ["weight_body_mass", "body_mass", "weight"],
  bp: ["blood_pressure"],
  waist: ["waist_circumference"],
} as const;

function of(samples: HealthSample[], names: readonly string[]) {
  return samples.filter((s) => names.includes(s.metric)).sort((a, b) => a.start.localeCompare(b.start));
}

/**
 * Cumulative metrics (steps, energy): per start time keep the largest reading across sources,
 * then add up. iPhone + Watch report the same steps, so a plain sum would double them.
 */
function cumulative(samples: HealthSample[], toUnit: (s: HealthSample) => number | undefined): number | undefined {
  const byStart = new Map<string, number>();
  for (const s of samples) {
    const v = toUnit(s);
    if (v == null) continue;
    byStart.set(s.start, Math.max(byStart.get(s.start) ?? 0, v));
  }
  if (!byStart.size) return undefined;
  return [...byStart.values()].reduce((a, b) => a + b, 0);
}

function average(values: (number | undefined)[]): number | undefined {
  const xs = values.filter((v): v is number => v != null);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined;
}

function kcal(s: HealthSample) {
  if (s.value == null) return undefined;
  return s.unit.toLowerCase() === "kj" ? s.value / 4.184 : s.value;
}

function pounds(s: HealthSample) {
  if (s.value == null) return undefined;
  const u = s.unit.toLowerCase();
  if (u === "kg") return s.value * 2.20462;
  if (u === "g") return s.value / 453.592;
  return s.value;
}

function inches(s: HealthSample) {
  if (s.value == null) return undefined;
  const u = s.unit.toLowerCase();
  if (u === "cm") return s.value / 2.54;
  if (u === "m") return s.value * 39.3701;
  return s.value;
}

const ASLEEP = new Set(["asleep", "core", "rem", "deep"]);

function hhmm(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Santo_Domingo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

function sleepSummary(samples: HealthSample[]): { hours?: number; bedtime?: string } {
  const nights = samples.filter((s) => s.extra && ("totalSleep" in s.extra || "sleepStart" in s.extra));
  if (nights.length) {
    const best = nights.reduce((a, b) => ((b.value ?? 0) > (a.value ?? 0) ? b : a));
    const startRaw = best.extra?.sleepStart ?? best.extra?.inBedStart;
    const bedIso = startRaw != null ? parseHaeDate(startRaw) : undefined;
    return { hours: best.value, bedtime: bedIso ? hhmm(bedIso) : undefined };
  }
  const stages = samples.filter((s) => ASLEEP.has(String(s.extra?.value ?? "").toLowerCase()));
  if (!stages.length) return {};
  return {
    hours: cumulative(stages, (s) => s.value),
    bedtime: hhmm(stages[0].start),
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Builds the fields of one day's `daily_logs` row from every stored sample of that day. */
export function dailyFromSamples(day: string, all: HealthSample[]): Partial<DailyLog> {
  const samples = all.filter((s) => s.day === day);
  const log: Partial<DailyLog> = { date: day };

  const steps = cumulative(of(samples, METRIC.steps), (s) => s.value);
  if (steps != null) log.steps = Math.round(steps);

  const active = cumulative(of(samples, METRIC.activeEnergy), kcal);
  if (active != null) log.activeCalories = Math.round(active);

  const rhr = average(of(samples, METRIC.restingHr).map((s) => s.value));
  if (rhr != null) log.restingHr = Math.round(rhr);

  const hrv = average(of(samples, METRIC.hrv).map((s) => s.value));
  if (hrv != null) log.hrvMs = Math.round(hrv);

  const sleep = sleepSummary(of(samples, METRIC.sleep));
  if (sleep.hours != null) log.sleepHours = r1(sleep.hours);
  if (sleep.bedtime) log.bedtime = sleep.bedtime;

  const weights = of(samples, METRIC.weight);
  const lastWeight = weights.length ? pounds(weights[weights.length - 1]) : undefined;
  if (lastWeight != null) log.weightLb = r1(lastWeight);

  // Morning reading: the first one of the day.
  const bp = of(samples, METRIC.bp).find((s) => s.extra?.systolic != null && s.extra?.diastolic != null);
  if (bp) {
    log.bpSystolic = Math.round(Number(bp.extra?.systolic));
    log.bpDiastolic = Math.round(Number(bp.extra?.diastolic));
  }

  const waists = of(samples, METRIC.waist);
  const lastWaist = waists.length ? inches(waists[waists.length - 1]) : undefined;
  if (lastWaist != null) log.waistIn = r1(lastWaist);

  return log;
}

export function touchedDays(parsed: Pick<ParsedHealthImport, "samples" | "workouts">): string[] {
  return [...new Set([...parsed.samples.map((s) => s.day), ...parsed.workouts.map((w) => w.date)])].sort();
}
