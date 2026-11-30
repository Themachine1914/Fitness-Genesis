import postgres from "postgres";
import type { DailyLog, HealthStore, Meal, Workout } from "./types";
import { normalizeWorkout, workoutKey } from "./merge";
import { defaultSettings, isSportId, type SportId } from "./sports";

type Sql = ReturnType<typeof postgres>;

const globalForSql = globalThis as unknown as { bitacoraSql?: Sql };

function sql(): Sql {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL no está configurada");
  }
  if (!globalForSql.bitacoraSql) {
    globalForSql.bitacoraSql = postgres(process.env.DATABASE_URL, {
      max: 1,
      ssl: process.env.DATABASE_SSL === "disable" ? false : "require",
      prepare: false,
    });
  }
  return globalForSql.bitacoraSql;
}

type LogRow = {
  date: string;
  weight_lb: number | null;
  waist_in: number | null;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  pulse: number | null;
  sleep_hours: number | null;
  bedtime: string | null;
  steps: number | null;
  active_calories: number | null;
  resting_hr: number | null;
  hrv_ms: number | null;
  alcohol_drinks: number | null;
  calories_manual: number | null;
  protein_manual_g: number | null;
  mood: number | null;
  stress: number | null;
  hunger: number | null;
  notes: string | null;
  source: DailyLog["source"] | null;
  updated_at: string;
};

function n(v: number | string | null | undefined): number | undefined {
  if (v == null) return undefined;
  const x = typeof v === "number" ? v : Number(v);
  return Number.isFinite(x) ? x : undefined;
}

function fromLog(row: LogRow): DailyLog {
  return {
    date: String(row.date).slice(0, 10),
    weightLb: n(row.weight_lb),
    waistIn: n(row.waist_in),
    bpSystolic: n(row.bp_systolic),
    bpDiastolic: n(row.bp_diastolic),
    pulse: n(row.pulse),
    sleepHours: n(row.sleep_hours),
    bedtime: row.bedtime ?? undefined,
    steps: n(row.steps),
    activeCalories: n(row.active_calories),
    restingHr: n(row.resting_hr),
    hrvMs: n(row.hrv_ms),
    alcoholDrinks: n(row.alcohol_drinks),
    caloriesManual: n(row.calories_manual),
    proteinManualG: n(row.protein_manual_g),
    mood: n(row.mood),
    stress: n(row.stress),
    hunger: n(row.hunger),
    notes: row.notes ?? undefined,
    source: row.source ?? undefined,
    updatedAt: row.updated_at,
  };
}

export const pgStore: HealthStore = {
  async getLog(date) {
    const rows = await sql()`select * from daily_logs where date = ${date}::date`;
    return rows[0] ? fromLog(rows[0] as LogRow) : undefined;
  },
  async listLogs(from, to) {
    const rows = await sql()`
      select * from daily_logs
      where date >= ${from}::date and date <= ${to}::date
      order by date
    `;
    return (rows as unknown as LogRow[]).map(fromLog);
  },
  async upsertLog(log) {
    const rows = await sql()`
      insert into daily_logs (
        date, weight_lb, waist_in, bp_systolic, bp_diastolic, pulse,
        sleep_hours, bedtime, steps, active_calories, resting_hr, hrv_ms, alcohol_drinks,
        calories_manual, protein_manual_g, mood, stress, hunger, notes, source, updated_at
      ) values (
        ${log.date}::date, ${log.weightLb ?? null}, ${log.waistIn ?? null},
        ${log.bpSystolic ?? null}, ${log.bpDiastolic ?? null}, ${log.pulse ?? null},
        ${log.sleepHours ?? null}, ${log.bedtime ?? null}, ${log.steps ?? null}, ${log.activeCalories ?? null},
        ${log.restingHr ?? null}, ${log.hrvMs ?? null}, ${log.alcoholDrinks ?? null},
        ${log.caloriesManual ?? null}, ${log.proteinManualG ?? null},
        ${log.mood ?? null}, ${log.stress ?? null}, ${log.hunger ?? null}, ${log.notes ?? null},
        ${log.source ?? null}, ${log.updatedAt}
      )
      on conflict (date) do update set
        weight_lb = excluded.weight_lb,
        waist_in = excluded.waist_in,
        bp_systolic = excluded.bp_systolic,
        bp_diastolic = excluded.bp_diastolic,
        pulse = excluded.pulse,
        sleep_hours = excluded.sleep_hours,
        bedtime = excluded.bedtime,
        steps = excluded.steps,
        active_calories = excluded.active_calories,
        resting_hr = excluded.resting_hr,
        hrv_ms = excluded.hrv_ms,
        alcohol_drinks = excluded.alcohol_drinks,
        calories_manual = excluded.calories_manual,
        protein_manual_g = excluded.protein_manual_g,
        mood = excluded.mood,
        stress = excluded.stress,
        hunger = excluded.hunger,
        notes = excluded.notes,
        source = excluded.source,
        updated_at = excluded.updated_at
      returning *
    `;
    return fromLog(rows[0] as LogRow);
  },
  async listWorkouts(from, to) {
    const rows = await sql()`
      select * from workouts
      where date >= ${from}::date and date <= ${to}::date
      order by date, created_at
    `;
    return rows.map((r) =>
      normalizeWorkout({
        id: r.id as string,
        date: String(r.date).slice(0, 10),
        sport: (r.sport as Workout["sport"]) || "other",
        type: r.type as string,
        title: (r.title as string | null) ?? undefined,
        durationMin: n(r.duration_min as number | null),
        avgHr: n(r.avg_hr as number | null),
        rpe: n(r.rpe as number | null),
        distanceKm: n(r.distance_km as number | null),
        paceMinPerKm: n(r.pace_min_per_km as number | null),
        speedKmh: n(r.speed_kmh as number | null),
        laps: n(r.laps as number | null),
        indoor: r.indoor == null ? undefined : Boolean(r.indoor),
        notes: (r.notes as string | null) ?? undefined,
        start: (r.start_at as string | null) ?? undefined,
        source: r.source as Workout["source"],
        externalId: (r.external_id as string | null) ?? undefined,
      }),
    );
  },
  async upsertWorkout(workout) {
    const key = workout.externalId || workoutKey(workout);
    const existing = workout.externalId
      ? await sql()`select id from workouts where external_id = ${key} limit 1`
      : [];
    const id = (existing[0]?.id as string | undefined) ?? workout.id;
    const w = normalizeWorkout(workout);
    await sql()`
      insert into workouts (
        id, date, type, sport, title, duration_min, avg_hr, rpe, distance_km,
        pace_min_per_km, speed_kmh, laps, indoor, notes, start_at, source, external_id
      )
      values (
        ${id}, ${w.date}::date, ${w.type}, ${w.sport}, ${w.title ?? null},
        ${w.durationMin ?? null}, ${w.avgHr ?? null}, ${w.rpe ?? null}, ${w.distanceKm ?? null},
        ${w.paceMinPerKm ?? null}, ${w.speedKmh ?? null}, ${w.laps ?? null},
        ${w.indoor ?? null}, ${w.notes ?? null}, ${w.start ?? null}, ${w.source}, ${key}
      )
      on conflict (id) do update set
        type = excluded.type,
        sport = excluded.sport,
        title = excluded.title,
        duration_min = excluded.duration_min,
        avg_hr = excluded.avg_hr,
        rpe = excluded.rpe,
        distance_km = excluded.distance_km,
        pace_min_per_km = excluded.pace_min_per_km,
        speed_kmh = excluded.speed_kmh,
        laps = excluded.laps,
        indoor = excluded.indoor,
        notes = excluded.notes,
        start_at = excluded.start_at,
        source = excluded.source,
        external_id = excluded.external_id
    `;
    return { ...w, id, externalId: key };
  },
  async deleteWorkout(id) {
    await sql()`delete from workouts where id = ${id}`;
  },
  async listMeals(from, to) {
    const rows = await sql()`
      select * from meals
      where date >= ${from}::date and date <= ${to}::date
      order by created_at
    `;
    return rows.map(
      (r) =>
        ({
          id: r.id,
          date: String(r.date).slice(0, 10),
          mealType: r.meal_type,
          description: r.description,
          items: r.items,
          calories: Number(r.calories),
          proteinG: Number(r.protein_g),
          carbsG: Number(r.carbs_g),
          fatG: Number(r.fat_g),
          sodiumMg: Number(r.sodium_mg),
          answers: r.answers ?? {},
          photoThumb: r.photo_thumb ?? undefined,
          usedAi: Boolean(r.used_ai),
          createdAt: r.created_at,
        }) as Meal,
    );
  },
  async addMeal(meal) {
    const db = sql();
    await db`
      insert into meals (
        id, date, meal_type, description, items, calories, protein_g, carbs_g,
        fat_g, sodium_mg, answers, photo_thumb, used_ai, created_at
      ) values (
        ${meal.id}, ${meal.date}::date, ${meal.mealType}, ${meal.description},
        ${db.json(meal.items as never)}, ${meal.calories}, ${meal.proteinG}, ${meal.carbsG},
        ${meal.fatG}, ${meal.sodiumMg}, ${db.json(meal.answers as never)},
        ${meal.photoThumb ?? null}, ${meal.usedAi}, ${meal.createdAt}
      )
    `;
    return meal;
  },
  async deleteMeal(id) {
    await sql()`delete from meals where id = ${id}`;
  },
  async getSettings() {
    const rows = await sql()`select * from settings where id = 'default' limit 1`;
    const row = rows[0];
    if (!row) return defaultSettings();
    return {
      sportFocus: isSportId(String(row.sport_focus)) ? (row.sport_focus as SportId) : defaultSettings().sportFocus,
      weeklySessionTarget: Number(row.weekly_session_target) || 3,
      updatedAt: String(row.updated_at),
    };
  },
  async updateSettings(patch) {
    const current = await pgStore.getSettings();
    const next = {
      sportFocus: isSportId(patch.sportFocus) ? patch.sportFocus : current.sportFocus,
      weeklySessionTarget:
        patch.weeklySessionTarget != null && patch.weeklySessionTarget > 0
          ? Math.min(14, Math.round(patch.weeklySessionTarget))
          : current.weeklySessionTarget,
      updatedAt: new Date().toISOString(),
    };
    await sql()`
      insert into settings (id, sport_focus, weekly_session_target, updated_at)
      values ('default', ${next.sportFocus}, ${next.weeklySessionTarget}, ${next.updatedAt})
      on conflict (id) do update set
        sport_focus = excluded.sport_focus,
        weekly_session_target = excluded.weekly_session_target,
        updated_at = excluded.updated_at
    `;
    return next;
  },
};
