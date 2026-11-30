import type { DailyLog, IngestPayload, LogSource, Workout } from "./types";
import { isValidDate, todayDate } from "./dates";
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

export function parseIngest(payload: IngestPayload): {
  date: string;
  log: Partial<DailyLog>;
  workouts: Workout[];
} {
  const date = isValidDate(payload.date) ? payload.date : todayDate();
  const log: Partial<DailyLog> = {
    date,
    weightLb: num(payload.weight_lb),
    waistIn: num(payload.waist_in),
    steps: num(payload.steps),
    activeCalories: num(payload.active_calories ?? payload.active_energy_kcal),
    restingHr: num(payload.resting_hr ?? payload.resting_heart_rate ?? payload.rhr),
    hrvMs: num(payload.hrv_ms ?? payload.hrv ?? payload.hrv_rmssd ?? payload.heart_rate_variability),
    sleepHours: num(payload.sleep_hours ?? payload.sleep),
    bedtime: parseBedtime(payload.bedtime ?? payload.sleep_bedtime ?? payload.sleep_start ?? payload.in_bed_time),
    bpSystolic: num(payload.blood_pressure?.systolic ?? payload.bp_systolic),
    bpDiastolic: num(payload.blood_pressure?.diastolic ?? payload.bp_diastolic),
    pulse: num(payload.blood_pressure?.pulse ?? payload.pulse),
    hunger: scale15(payload.hunger),
    mood: scale15(payload.mood),
    stress: scale15(payload.stress),
    alcoholDrinks: num(payload.alcohol_drinks ?? payload.drinks),
  };

  const workouts = (payload.workouts ?? [])
    .map((w) => {
      const type = (w.type || w.name || w.title || w.sport || "").trim();
      if (!type) return null;
      const durationMin = num(w.duration_min ?? w.duration_minutes);
      const avgHr = num(w.avg_hr ?? w.average_hr);
      const distanceKm =
        num(w.distance_km) ?? (num(w.distance_m) != null ? round2((num(w.distance_m) as number) / 1000) : undefined);
      const sport = isSportId(w.sport) ? w.sport : inferSport(w.sport || type);
      const indoor = w.indoor ?? inferIndoor(type, sport);
      const start = w.start;
      const externalId = w.id || [date, sport, type, start || durationMin || "na"].join(":");
      const workout: Workout = normalizeWorkout({
        id: nid("wo"),
        date,
        sport,
        type,
        title: w.title,
        durationMin,
        avgHr,
        rpe: num(w.rpe),
        distanceKm,
        paceMinPerKm: num(w.pace_min_per_km),
        speedKmh: num(w.speed_kmh),
        laps: num(w.laps),
        indoor,
        notes: w.notes,
        start,
        source: "apple_health",
        externalId,
      });
      return workout;
    })
    .filter((w): w is Workout => Boolean(w));

  return { date, log, workouts };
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
