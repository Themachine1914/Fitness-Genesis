import type { DailyLog, IngestPayload, LogSource, Workout } from "./types";
import { todayDate } from "./dates";
import {
  asList,
  looseNum,
  lowerRecord,
  parseDistanceKm,
  parseDurationMin,
  parseEnergyKcal,
  parseFlexibleDate,
  parseFlexibleDateTime,
  parseHeartRate,
  pick,
} from "./parse-qty";
import { derivedPace, derivedSpeed, inferIndoor, inferSport, isSportId, round2 } from "./sports";
import { nid, num, parseBedtime, scale15 } from "./utils";

const LOG_KEYS = [
  "weightLb",
  "waistIn",
  "bpSystolic",
  "bpDiastolic",
  "pulse",
  "sleepHours",
  "bedtime",
  "steps",
  "activeCalories",
  "restingHr",
  "hrvMs",
  "alcoholDrinks",
  "caloriesManual",
  "proteinManualG",
  "mood",
  "stress",
  "hunger",
  "notes",
] as const;

type LogField = (typeof LOG_KEYS)[number];

export function mergeLogFields(
  current: DailyLog | undefined,
  incoming: Partial<DailyLog>,
  source: LogSource,
): DailyLog {
  const date = incoming.date || current?.date;
  if (!date) throw new Error("Falta la fecha");
  const next: DailyLog = {
    ...(current ?? { date, updatedAt: new Date().toISOString() }),
    date,
    updatedAt: new Date().toISOString(),
  };
  for (const key of LOG_KEYS) {
    const value = incoming[key];
    if (value !== undefined && value !== null && value !== "") {
      (next as Record<LogField, unknown>)[key] = value;
    }
  }
  if (incoming.notes !== undefined) next.notes = incoming.notes;
  if (incoming.bedtime !== undefined) {
    const parsed = parseBedtime(incoming.bedtime);
    if (parsed) next.bedtime = parsed;
  }
  next.source = current && current.source && current.source !== source ? "merged" : source;
  return next;
}

export function logHasValues(log: Partial<DailyLog>): boolean {
  return LOG_KEYS.some((key) => {
    const value = log[key];
    return value !== undefined && value !== null && value !== "";
  });
}

const TYPE_KEYS = [
  "type",
  "name",
  "title",
  "sport",
  "tipo",
  "entrenamiento",
  "workout_type",
  "workout type",
  "tipo de entrenamiento",
  "workouttype",
];

const START_KEYS = [
  "start",
  "start_at",
  "start_date",
  "start date",
  "fecha_inicio",
  "fecha de inicio",
  "workout_start",
  "inicio",
];

const END_KEYS = ["end", "end_at", "end_date", "end date", "fecha_fin", "fecha de finalizacion", "fecha de finalización", "workout_end", "fin"];

const DURATION_KEYS = [
  "duration_min",
  "duration_minutes",
  "duration",
  "duracion",
  "duración",
  "tiempo",
  "workout_duration",
  "workout duration",
];

const DURATION_SEC_KEYS = [
  "duration_seconds",
  "duration_s",
  "duration_sec",
  "elapsed_time",
  "elapsed_time_seconds",
  "workout_duration_s",
];

const DIST_KEYS = ["distance_km", "distance", "distancia", "workout_distance", "workout distance"];
const DIST_M_KEYS = ["distance_m", "distance_meters", "distancia_m"];
const HR_KEYS = [
  "avg_hr",
  "average_hr",
  "heart_rate",
  "average_heart_rate",
  "average heart rate",
  "fc",
  "fc_media",
  "frecuencia_cardiaca",
  "frecuencia cardiaca promedio",
  "frecuencia cardíaca promedio",
  "hr",
  "workout_avg_hr",
  "workout_hr",
];
const MAX_HR_KEYS = ["max_hr", "maximum_hr", "max heart rate", "frecuencia cardiaca maxima", "frecuencia cardíaca máxima", "workout_max_hr"];
const KCAL_KEYS = [
  "active_kcal",
  "active_calories",
  "active_energy",
  "active energy",
  "energia activa",
  "energía activa",
  "kcal",
  "calories",
  "workout_kcal",
  "workout_calories",
];

function parseMaybeJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const s = value.trim();
  if (!s || (s[0] !== "{" && s[0] !== "[")) return value;
  try {
    return JSON.parse(s);
  } catch {
    return value;
  }
}

function asWorkoutObjects(value: unknown): unknown[] {
  const parsed = parseMaybeJson(value);
  const out: unknown[] = [];
  for (const item of asList(parsed)) {
    const inner = parseMaybeJson(item);
    if (inner && typeof inner === "object" && !Array.isArray(inner)) out.push(inner);
  }
  return out;
}

function hasWorkoutHints(obj: Record<string, unknown>): boolean {
  return (
    pick(obj, TYPE_KEYS) != null ||
    pick(obj, START_KEYS) != null ||
    pick(obj, ["workout_duration", "workout_distance", "workout_kcal", "workout_avg_hr"]) != null
  );
}

function collectWorkoutRaw(root: Record<string, unknown>): unknown[] {
  const listed = [...asWorkoutObjects(root.workouts), ...asWorkoutObjects(root.workout)];
  if (listed.length) return listed;
  return hasWorkoutHints(root) ? [root] : [];
}

function warnIfBad(warnings: string[], label: string, raw: unknown, parsed: unknown) {
  if (raw != null && raw !== "" && parsed == null) {
    warnings.push(`${label} ignorado: ${String(raw)}`);
  }
}

export function parseIngest(payload: IngestPayload | Record<string, unknown> | unknown): {
  date: string;
  log: Partial<DailyLog>;
  workouts: Workout[];
  warnings: string[];
} {
  const warnings: string[] = [];
  const root = lowerRecord(payload);
  if (!root) {
    return { date: todayDate(), log: { date: todayDate() }, workouts: [], warnings: ["JSON no es un objeto"] };
  }

  const workoutRows = collectWorkoutRaw(root);
  const firstWo = lowerRecord(workoutRows[0]);
  const date =
    parseFlexibleDate(pick(root, ["date", "fecha", "day"])) ??
    parseFlexibleDate(pick(firstWo ?? {}, ["date", "fecha", ...START_KEYS])) ??
    todayDate();

  const bp = lowerRecord(root.blood_pressure) ?? lowerRecord(root.presion);

  const weightRaw = pick(root, ["weight_lb", "weight", "peso"]);
  const waistRaw = pick(root, ["waist_in", "waist", "cintura"]);
  const stepsRaw = pick(root, ["steps", "pasos"]);
  const energyRaw = pick(root, [
    "active_calories",
    "active_energy_kcal",
    "active_energy",
    "energy",
    "kcal",
    "calorias",
    "calorías",
  ]);
  const rhrRaw = pick(root, ["resting_hr", "resting_heart_rate", "rhr"]);
  const hrvRaw = pick(root, ["hrv_ms", "hrv", "hrv_rmssd", "heart_rate_variability"]);
  const sleepRaw = pick(root, ["sleep_hours", "sleep", "sueno", "sueño"]);
  const sysRaw = pick(bp ?? {}, ["systolic", "sistolica", "sistólica"]) ?? pick(root, ["bp_systolic"]);
  const diaRaw = pick(bp ?? {}, ["diastolic", "diastolica", "diastólica"]) ?? pick(root, ["bp_diastolic"]);
  const pulseRaw = pick(bp ?? {}, ["pulse", "pulso"]) ?? pick(root, ["pulse"]);
  const drinksRaw = pick(root, ["alcohol_drinks", "drinks", "tragos"]);

  const weightLb = num(weightRaw);
  const waistIn = num(waistRaw);
  const steps = num(stepsRaw);
  const activeCalories = parseEnergyKcal(energyRaw);
  const restingHr = parseHeartRate(rhrRaw);
  const hrvMs = num(hrvRaw);
  const sleepHours = num(sleepRaw);
  const bpSystolic = num(sysRaw);
  const bpDiastolic = num(diaRaw);
  const pulse = parseHeartRate(pulseRaw) ?? num(pulseRaw);
  const alcoholDrinks = num(drinksRaw);

  warnIfBad(warnings, "peso", weightRaw, weightLb);
  warnIfBad(warnings, "pasos", stepsRaw, steps);
  warnIfBad(warnings, "energía", energyRaw, activeCalories);
  warnIfBad(warnings, "fc en reposo", rhrRaw, restingHr);
  warnIfBad(warnings, "duración de sueño", sleepRaw, sleepHours);

  const log: Partial<DailyLog> = {
    date,
    weightLb,
    waistIn,
    steps,
    activeCalories,
    restingHr,
    hrvMs,
    sleepHours,
    bedtime: parseBedtime(
      pick(root, ["bedtime", "sleep_bedtime", "sleep_start", "in_bed_time", "hora_sueno", "hora_sueño"]),
    ),
    bpSystolic,
    bpDiastolic,
    pulse,
    hunger: scale15(pick(root, ["hunger", "hambre"])),
    mood: scale15(pick(root, ["mood", "animo", "ánimo"])),
    stress: scale15(pick(root, ["stress", "estres", "estrés"])),
    alcoholDrinks,
  };

  const workouts: Workout[] = [];
  workoutRows.forEach((raw, i) => {
    try {
      const w = lowerRecord(raw);
      if (!w) {
        warnings.push(`workout[${i}] ignorado: no es un objeto`);
        return;
      }
      const typeRaw = pick(w, TYPE_KEYS);
      let type = String(typeRaw ?? "").trim();

      const startIso = parseFlexibleDateTime(pick(w, START_KEYS));
      const endIso = parseFlexibleDateTime(pick(w, END_KEYS));

      const durationRaw = pick(w, DURATION_KEYS);
      const secondsRaw = pick(w, DURATION_SEC_KEYS);
      let durationMin = parseDurationMin(durationRaw);
      if (durationMin == null && secondsRaw != null) {
        const sec = looseNum(secondsRaw);
        if (sec != null && sec >= 0) durationMin = round2(sec / 60);
      }
      if (durationMin == null && startIso && endIso) {
        const ms = Date.parse(endIso) - Date.parse(startIso);
        if (Number.isFinite(ms) && ms > 0) durationMin = round2(ms / 60000);
      }
      if (durationRaw != null || secondsRaw != null) {
        warnIfBad(warnings, `workout[${i}] duración`, durationRaw ?? secondsRaw, durationMin);
      }

      const hrRaw = pick(w, HR_KEYS);
      const avgHr = parseHeartRate(hrRaw);
      if (hrRaw != null) warnIfBad(warnings, `workout[${i}] fc`, hrRaw, avgHr);
      const maxHr = parseHeartRate(pick(w, MAX_HR_KEYS));

      const distRaw = pick(w, DIST_KEYS);
      const distM = pick(w, DIST_M_KEYS);
      let distanceKm = distRaw != null ? parseDistanceKm(distRaw) : undefined;
      if (distanceKm == null && distM != null) {
        const meters = looseNum(distM);
        if (meters != null) distanceKm = round2(meters / 1000);
      }
      if (distRaw != null || distM != null) {
        warnIfBad(warnings, `workout[${i}] distancia`, distRaw ?? distM, distanceKm);
      }

      const logLike = pick(w, ["steps", "pasos", "weight_lb", "peso", "resting_hr"]) != null;
      const kcalRaw = pick(w, logLike ? ["active_kcal", "workout_kcal", "workout_calories"] : KCAL_KEYS);
      const activeKcal = kcalRaw != null ? parseEnergyKcal(kcalRaw) : undefined;

      if (!type) {
        type = distanceKm != null && distanceKm > 0 ? "Caminata" : "";
      }
      if (!type) {
        warnings.push(`workout[${i}] ignorado: falta el tipo`);
        return;
      }

      const sportRaw = String(pick(w, ["sport"]) ?? "");
      const sport = isSportId(sportRaw) ? sportRaw : inferSport(sportRaw || type);
      const indoor = typeof w.indoor === "boolean" ? w.indoor : inferIndoor(type, sport);
      const start = startIso ?? (pick(w, START_KEYS) != null ? String(pick(w, START_KEYS)) : undefined);
      const woDate = parseFlexibleDate(startIso) ?? parseFlexibleDate(pick(w, ["date", "fecha"])) ?? date;
      const givenId = pick(w, ["id", "uuid", "uuid_workout", "workout_id"]);
      const externalId = workoutExternalId({
        id: givenId,
        start,
        date: woDate,
        sport,
        type,
        durationMin,
      });
      workouts.push(
        normalizeWorkout({
          id: nid("wo"),
          date: woDate,
          sport,
          type,
          title: w.title != null ? String(w.title) : undefined,
          durationMin,
          avgHr,
          maxHr,
          rpe: num(w.rpe),
          distanceKm,
          paceMinPerKm: num(w.pace_min_per_km) ?? num(w.pace),
          speedKmh: num(w.speed_kmh),
          laps: num(w.laps),
          indoor,
          activeKcal,
          notes: w.notes != null ? String(w.notes) : undefined,
          start,
          source: "apple_health",
          externalId,
        }),
      );
    } catch (err) {
      warnings.push(`workout[${i}] ignorado: ${err instanceof Error ? err.message : "error"}`);
    }
  });

  return { date, log, workouts, warnings };
}

export function workoutExternalId(opts: {
  id?: unknown;
  start?: string;
  date: string;
  sport: string;
  type: string;
  durationMin?: number;
}): string {
  const given = opts.id != null && opts.id !== "" ? String(opts.id).trim() : "";
  if (given && given !== "undefined" && given !== "null") return given;
  if (opts.start) return `hk:${opts.start}`;
  return `hk:${opts.date}:${opts.sport}:${opts.type}:${opts.durationMin ?? "na"}`;
}

export function workoutKey(w: Workout): string {
  return w.externalId || workoutExternalId({
    start: w.start,
    date: w.date,
    sport: w.sport,
    type: w.type,
    durationMin: w.durationMin,
  });
}

export function normalizeWorkout(w: Workout): Workout {
  const sport = isSportId(w.sport) ? w.sport : inferSport(w.type || w.title);
  const pace = w.paceMinPerKm ?? derivedPace(w.distanceKm, w.durationMin);
  const speed = w.speedKmh ?? derivedSpeed(w.distanceKm, w.durationMin);
  return {
    ...w,
    sport,
    type: w.type || sport,
    indoor: w.indoor ?? inferIndoor(w.type || w.title, sport),
    paceMinPerKm: pace != null ? round2(pace) : undefined,
    speedKmh: speed != null ? round2(speed) : undefined,
  };
}
