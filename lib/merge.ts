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

function collectWorkoutRaw(root: Record<string, unknown>): unknown[] {
  const listed = [...asList(root.workouts), ...asList(root.workout)];
  if (listed.length) return listed;
  const looksLikeWorkout = pick(root, [
    "type",
    "name",
    "title",
    "sport",
    "tipo",
    "entrenamiento",
    "duration",
    "duration_min",
    "duracion",
  ]);
  return looksLikeWorkout != null ? [root] : [];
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
    parseFlexibleDate(pick(firstWo ?? {}, ["date", "fecha", "start", "inicio"])) ??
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
      const type = String(
        pick(w, ["type", "name", "title", "sport", "tipo", "entrenamiento", "workout_type"]) ?? "",
      ).trim();
      if (!type) {
        warnings.push(`workout[${i}] ignorado: falta el tipo`);
        return;
      }

      const durationRaw = pick(w, ["duration_min", "duration_minutes", "duration", "duracion", "duración", "tiempo"]);
      const secondsRaw = pick(w, ["duration_seconds", "elapsed_time", "elapsed_time_seconds"]);
      let durationMin = parseDurationMin(durationRaw);
      if (durationMin == null && secondsRaw != null) {
        const sec = looseNum(secondsRaw);
        if (sec != null && sec >= 0) durationMin = round2(sec / 60);
      }
      warnIfBad(warnings, `workout[${i}] duración`, durationRaw ?? secondsRaw, durationMin);

      const hrRaw = pick(w, [
        "avg_hr",
        "average_hr",
        "heart_rate",
        "average_heart_rate",
        "fc",
        "fc_media",
        "frecuencia_cardiaca",
        "hr",
      ]);
      const avgHr = parseHeartRate(hrRaw);
      warnIfBad(warnings, `workout[${i}] fc`, hrRaw, avgHr);

      const distRaw = pick(w, ["distance_km", "distance", "distancia"]);
      const distM = pick(w, ["distance_m"]);
      let distanceKm = distRaw != null ? parseDistanceKm(distRaw) : undefined;
      if (distanceKm == null && distM != null) {
        const meters = looseNum(distM);
        if (meters != null) distanceKm = round2(meters / 1000);
      }
      if (distRaw != null || distM != null) {
        warnIfBad(warnings, `workout[${i}] distancia`, distRaw ?? distM, distanceKm);
      }

      const sportRaw = String(w.sport ?? "");
      const sport = isSportId(sportRaw) ? sportRaw : inferSport(sportRaw || type);
      const indoor = typeof w.indoor === "boolean" ? w.indoor : inferIndoor(type, sport);
      const start = w.start != null ? String(w.start) : undefined;
      const externalId = String(w.id || [date, sport, type, start || durationMin || "na"].join(":"));
      workouts.push(
        normalizeWorkout({
          id: nid("wo"),
          date,
          sport,
          type,
          title: w.title != null ? String(w.title) : undefined,
          durationMin,
          avgHr,
          rpe: num(w.rpe),
          distanceKm,
          paceMinPerKm: num(w.pace_min_per_km),
          speedKmh: num(w.speed_kmh),
          laps: num(w.laps),
          indoor,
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

export function workoutKey(w: Workout): string {
  return w.externalId || `${w.date}:${w.sport}:${w.type}:${w.start ?? w.durationMin ?? ""}`;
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
