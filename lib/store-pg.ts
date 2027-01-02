import postgres from "postgres";
import { isoDay, isoStamp } from "./dates";
import { sanitizeScannedFood, type ScannedFood } from "./barcode";
import { isSplitScenario, sanitizeSplit } from "./day-plans";
import { dedupeSamples, type HealthSample } from "./health-import";
import { normalizeWorkout, workoutKey } from "./merge";
import { sanitizeLadleCups } from "./portions";
import { sanitizeAlcoholShopping, sanitizeBudgetRd } from "./products";
import { defaultSettings, isSportId, type SportId } from "./sports";
import type { AppSettings, DailyLog, DayFood, HealthStore, Meal, MenuPref, PlannedMeal, ShoppingCheck, Workout } from "./types";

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

function jsonObject(v: unknown): Record<string, unknown> | undefined {
  const parsed = typeof v === "string" ? (() => { try { return JSON.parse(v); } catch { return undefined; } })() : v;
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : undefined;
}

function pgCode(err: unknown): string | undefined {
  return err && typeof err === "object" && "code" in err ? String((err as { code: unknown }).code) : undefined;
}

function isMissingRelation(err: unknown) {
  return pgCode(err) === "42P01";
}

function isMissingColumn(err: unknown) {
  return pgCode(err) === "42703";
}

function fromLog(row: LogRow): DailyLog {
  return {
    date: isoDay(row.date),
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
    updatedAt: isoStamp(row.updated_at),
  };
}

/** Everything the app stores for one person. Every query is limited to `u`. */
export function pgStoreFor(u: string): HealthStore {
  // Genesis's settings row predates accounts and is still called "default".
  const settingsId = u === "genesis" ? "default" : u;
  const self: HealthStore = {
  async getLog(date) {
    const rows = await sql()`select * from daily_logs where user_id = ${u} and date = ${date}::date`;
    return rows[0] ? fromLog(rows[0] as LogRow) : undefined;
  },
  async listLogs(from, to) {
    const rows = await sql()`
      select * from daily_logs
      where user_id = ${u} and date >= ${from}::date and date <= ${to}::date
      order by date
    `;
    return (rows as unknown as LogRow[]).map(fromLog);
  },
  async upsertLog(log) {
    const rows = await sql()`
      insert into daily_logs (
        user_id, date, weight_lb, waist_in, bp_systolic, bp_diastolic, pulse,
        sleep_hours, bedtime, steps, active_calories, resting_hr, hrv_ms, alcohol_drinks,
        calories_manual, protein_manual_g, mood, stress, hunger, notes, source, updated_at
      ) values (
        ${u}, ${log.date}::date, ${log.weightLb ?? null}, ${log.waistIn ?? null},
        ${log.bpSystolic ?? null}, ${log.bpDiastolic ?? null}, ${log.pulse ?? null},
        ${log.sleepHours ?? null}, ${log.bedtime ?? null}, ${log.steps ?? null}, ${log.activeCalories ?? null},
        ${log.restingHr ?? null}, ${log.hrvMs ?? null}, ${log.alcoholDrinks ?? null},
        ${log.caloriesManual ?? null}, ${log.proteinManualG ?? null},
        ${log.mood ?? null}, ${log.stress ?? null}, ${log.hunger ?? null}, ${log.notes ?? null},
        ${log.source ?? null}, ${log.updatedAt}
      )
      on conflict (user_id, date) do update set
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
      where user_id = ${u} and date >= ${from}::date and date <= ${to}::date
      order by date, created_at
    `;
    return rows.map((r) =>
      normalizeWorkout({
        id: r.id as string,
        date: isoDay(r.date),
        sport: (r.sport as Workout["sport"]) || "other",
        type: r.type as string,
        title: (r.title as string | null) ?? undefined,
        durationMin: n(r.duration_min as number | null),
        avgHr: n(r.avg_hr as number | null),
        maxHr: n(r.max_hr as number | null),
        rpe: n(r.rpe as number | null),
        distanceKm: n(r.distance_km as number | null),
        activeKcal: n(r.active_kcal as number | null),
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
    const w = normalizeWorkout(workout);
    const key = workout.externalId || workoutKey(w);
    let existing: { id: string }[] = [];
    try {
      existing = (await sql()`select id from workouts where user_id = ${u} and external_id = ${key} limit 1`) as { id: string }[];
      if (!existing[0] && w.start) {
        existing = (await sql()`select id from workouts where user_id = ${u} and start_at = ${w.start} limit 1`) as { id: string }[];
      }
    } catch {
      existing = [];
    }
    const id = existing[0]?.id ?? workout.id;
    try {
      await sql()`
        insert into workouts (
          user_id, id, date, type, sport, title, duration_min, avg_hr, max_hr, rpe, distance_km,
          pace_min_per_km, speed_kmh, laps, indoor, active_kcal, notes, start_at, source, external_id
        )
        values (
          ${u}, ${id}, ${w.date}::date, ${w.type}, ${w.sport}, ${w.title ?? null},
          ${w.durationMin ?? null}, ${w.avgHr ?? null}, ${w.maxHr ?? null}, ${w.rpe ?? null}, ${w.distanceKm ?? null},
          ${w.paceMinPerKm ?? null}, ${w.speedKmh ?? null}, ${w.laps ?? null},
          ${w.indoor ?? null}, ${w.activeKcal ?? null}, ${w.notes ?? null}, ${w.start ?? null}, ${w.source}, ${key}
        )
        on conflict (id) do update set
          type = excluded.type,
          sport = excluded.sport,
          title = excluded.title,
          duration_min = excluded.duration_min,
          avg_hr = excluded.avg_hr,
          max_hr = excluded.max_hr,
          rpe = excluded.rpe,
          distance_km = excluded.distance_km,
          pace_min_per_km = excluded.pace_min_per_km,
          speed_kmh = excluded.speed_kmh,
          laps = excluded.laps,
          indoor = excluded.indoor,
          active_kcal = excluded.active_kcal,
          notes = excluded.notes,
          start_at = excluded.start_at,
          source = excluded.source,
          external_id = excluded.external_id
      `;
    } catch (err) {
      if (!isMissingColumn(err)) throw err;
      await sql()`
        insert into workouts (
          user_id, id, date, type, sport, title, duration_min, avg_hr, rpe, distance_km,
          pace_min_per_km, speed_kmh, laps, indoor, notes, start_at, source, external_id
        )
        values (
          ${u}, ${id}, ${w.date}::date, ${w.type}, ${w.sport}, ${w.title ?? null},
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
    }
    return { ...w, id, externalId: key };
  },
  async deleteWorkout(id) {
    await sql()`delete from workouts where user_id = ${u} and (id = ${id} or external_id = ${id})`;
  },
  async listMeals(from, to) {
    const rows = await sql()`
      select * from meals
      where user_id = ${u} and date >= ${from}::date and date <= ${to}::date
      order by created_at
    `;
    return rows.map(
      (r) =>
        ({
          id: r.id,
          date: isoDay(r.date),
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
          createdAt: isoStamp(r.created_at),
        }) as Meal,
    );
  },
  async addMeal(meal) {
    const db = sql();
    await db`
      insert into meals (
        user_id, id, date, meal_type, description, items, calories, protein_g, carbs_g,
        fat_g, sodium_mg, answers, photo_thumb, used_ai, created_at
      ) values (
        ${u}, ${meal.id}, ${meal.date}::date, ${meal.mealType}, ${meal.description},
        ${db.json(meal.items as never)}, ${meal.calories}, ${meal.proteinG}, ${meal.carbsG},
        ${meal.fatG}, ${meal.sodiumMg}, ${db.json(meal.answers as never)},
        ${meal.photoThumb ?? null}, ${meal.usedAi}, ${meal.createdAt}
      )
    `;
    return meal;
  },
  async deleteMeal(id) {
    await sql()`delete from meals where user_id = ${u} and id = ${id}`;
  },
  async updateMeal(meal) {
    const db = sql();
    await db`
      update meals set
        description = ${meal.description},
        items = ${db.json(meal.items as never)},
        calories = ${meal.calories},
        protein_g = ${meal.proteinG},
        carbs_g = ${meal.carbsG},
        fat_g = ${meal.fatG},
        sodium_mg = ${meal.sodiumMg}
      where user_id = ${u} and id = ${meal.id}
    `;
    return meal;
  },
  async listPlanned(from, to) {
    try {
      const rows = await sql()`
        select * from planned_meals
        where user_id = ${u} and date >= ${from}::date and date <= ${to}::date
        order by created_at
      `;
    return rows.map(
      (r) =>
        ({
          id: r.id,
          date: isoDay(r.date),
          mealType: r.meal_type,
          menuItemId: r.menu_item_id,
          name: r.name,
          portion: r.portion ?? "",
          calories: Number(r.calories),
          proteinG: Number(r.protein_g),
          scale: n(r.scale as number | null),
          lowSodium: r.low_sodium == null ? undefined : Boolean(r.low_sodium),
          dayStyle: (r.day_style as string | null) ?? undefined,
          createdAt: isoStamp(r.created_at),
        }) as PlannedMeal,
    );
    } catch (err) {
      if (isMissingRelation(err)) return [];
      throw err;
    }
  },
  async addPlanned(plan) {
    try {
      await sql()`
        insert into planned_meals (
          user_id, id, date, meal_type, menu_item_id, name, portion, calories, protein_g,
          scale, low_sodium, day_style, created_at
        ) values (
          ${u}, ${plan.id}, ${plan.date}::date, ${plan.mealType}, ${plan.menuItemId},
          ${plan.name}, ${plan.portion}, ${plan.calories}, ${plan.proteinG},
          ${plan.scale ?? null}, ${plan.lowSodium ?? null}, ${plan.dayStyle ?? null}, ${plan.createdAt}
        )
      `;
    } catch (err) {
      if (isMissingRelation(err)) {
        throw new Error("Falta migración 004_menu_plans.sql (tabla planned_meals)");
      }
      throw err;
    }
    return plan;
  },
  async deletePlanned(id) {
    try {
      await sql()`delete from planned_meals where user_id = ${u} and id = ${id}`;
    } catch (err) {
      if (isMissingRelation(err)) return;
      throw err;
    }
  },
  async replacePlannedMeals(date, mealTypes, meals) {
    try {
      const db = sql();
      await db`
        delete from planned_meals
        where user_id = ${u} and date = ${date}::date and meal_type in ${db(mealTypes)}
      `;
      for (const plan of meals) {
        await self.addPlanned(plan);
      }
      return meals;
    } catch (err) {
      if (isMissingRelation(err)) {
        throw new Error("Falta migración 004_menu_plans.sql (tabla planned_meals)");
      }
      throw err;
    }
  },
  async getDayFood(date) {
    try {
      const rows = await sql()`select * from day_food_plans where user_id = ${u} and date = ${date}::date limit 1`;
      const row = rows[0];
      if (!row) return undefined;
      return {
        date: isoDay(row.date),
        calorieTarget: Number(row.calorie_target),
        chosenStyle: (row.chosen_style as string | null) ?? null,
        splitScenario: isSplitScenario(String(row.split_scenario ?? "")) ? (row.split_scenario as DayFood["splitScenario"]) : null,
        updatedAt: isoStamp(row.updated_at),
      } satisfies DayFood;
    } catch (err) {
      if (isMissingRelation(err)) return undefined;
      throw err;
    }
  },
  async upsertDayFood(row) {
    try {
      await sql()`
        insert into day_food_plans (user_id, date, calorie_target, chosen_style, split_scenario, updated_at)
        values (${u}, ${row.date}::date, ${row.calorieTarget}, ${row.chosenStyle}, ${row.splitScenario}, ${row.updatedAt})
        on conflict (user_id, date) do update set
          calorie_target = excluded.calorie_target,
          chosen_style = excluded.chosen_style,
          split_scenario = excluded.split_scenario,
          updated_at = excluded.updated_at
      `;
      return row;
    } catch (err) {
      if (isMissingRelation(err)) {
        throw new Error("Falta migración 004_menu_plans.sql (tabla day_food_plans)");
      }
      if (isMissingColumn(err)) {
        await sql()`
          insert into day_food_plans (user_id, date, calorie_target, chosen_style, updated_at)
          values (${u}, ${row.date}::date, ${row.calorieTarget}, ${row.chosenStyle}, ${row.updatedAt})
          on conflict (user_id, date) do update set
            calorie_target = excluded.calorie_target,
            chosen_style = excluded.chosen_style,
            updated_at = excluded.updated_at
        `;
        return row;
      }
      throw err;
    }
  },
  async listShoppingChecks(rangeStart, weeks) {
    try {
      const rows = await sql()`
        select * from shopping_checks
        where user_id = ${u} and range_start = ${rangeStart}::date and weeks = ${weeks}
      `;
      return rows.map(
        (r) =>
          ({
            productId: String(r.product_id),
            rangeStart: isoDay(r.range_start),
            weeks: Number(r.weeks) || 1,
            bought: Boolean(r.bought),
            updatedAt: isoStamp(r.updated_at),
          }) satisfies ShoppingCheck,
      );
    } catch (err) {
      if (isMissingRelation(err)) return [];
      throw err;
    }
  },
  async upsertShoppingCheck(row) {
    try {
      await sql()`
        insert into shopping_checks (user_id, product_id, range_start, weeks, bought, updated_at)
        values (${u}, ${row.productId}, ${row.rangeStart}::date, ${row.weeks}, ${row.bought}, ${row.updatedAt})
        on conflict (user_id, product_id, range_start, weeks) do update set
          bought = excluded.bought,
          updated_at = excluded.updated_at
      `;
      return row;
    } catch (err) {
      if (isMissingRelation(err)) {
        throw new Error("Falta migración 005_shopping.sql (tabla shopping_checks)");
      }
      throw err;
    }
  },
  async getPrefs() {
    try {
      const rows = await sql()`select * from menu_prefs where user_id = ${u}`;
      const out: Record<string, MenuPref> = {};
      for (const r of rows) {
        const id = String(r.menu_item_id);
        out[id] = {
          menuItemId: id,
          picks: Number(r.picks) || 0,
          swapsIn: Number(r.swaps_in) || 0,
          swapsOut: Number(r.swaps_out) || 0,
        };
      }
      return out;
    } catch (err) {
      if (isMissingRelation(err)) return {};
      throw err;
    }
  },
  async recordPref(itemId, kind) {
    const empty: MenuPref = { menuItemId: itemId, picks: 0, swapsIn: 0, swapsOut: 0 };
    try {
      const picks = kind === "pick" ? 1 : 0;
      const swapsIn = kind === "swapIn" ? 1 : 0;
      const swapsOut = kind === "swapOut" ? 1 : 0;
      const rows = await sql()`
        insert into menu_prefs (user_id, menu_item_id, picks, swaps_in, swaps_out, updated_at)
        values (${u}, ${itemId}, ${picks}, ${swapsIn}, ${swapsOut}, ${new Date().toISOString()})
        on conflict (user_id, menu_item_id) do update set
          picks = menu_prefs.picks + ${picks},
          swaps_in = menu_prefs.swaps_in + ${swapsIn},
          swaps_out = menu_prefs.swaps_out + ${swapsOut},
          updated_at = excluded.updated_at
        returning *
      `;
      const r = rows[0];
      if (!r) return empty;
      return {
        menuItemId: String(r.menu_item_id),
        picks: Number(r.picks) || 0,
        swapsIn: Number(r.swaps_in) || 0,
        swapsOut: Number(r.swaps_out) || 0,
      };
    } catch (err) {
      if (isMissingRelation(err)) return empty;
      throw err;
    }
  },
  async upsertHealthSamples(samples) {
    const rows = dedupeSamples(samples);
    const db = sql();
    let written = 0;
    // Arrays + unnest: one round trip per 1,000 rows instead of one per reading.
    for (let i = 0; i < rows.length; i += 1000) {
      const chunk = rows.slice(i, i + 1000);
      await db`
        insert into health_samples (user_id, metric, start_at, source, end_at, day, value, unit, origin, extra, received_at)
        select ${u}, metric, start_at, source, end_at, day, value, unit, origin, extra::jsonb, now()
        from unnest(
          ${chunk.map((r) => r.metric)}::text[],
          ${chunk.map((r) => r.start)}::timestamptz[],
          ${chunk.map((r) => r.source)}::text[],
          ${chunk.map((r) => r.end ?? null)}::timestamptz[],
          ${chunk.map((r) => r.day)}::date[],
          ${chunk.map((r) => (r.value == null ? null : String(r.value)))}::numeric[],
          ${chunk.map((r) => r.unit)}::text[],
          ${chunk.map((r) => r.origin)}::text[],
          ${chunk.map((r) => (r.extra ? JSON.stringify(r.extra) : null))}::text[]
        ) as t(metric, start_at, source, end_at, day, value, unit, origin, extra)
        on conflict (user_id, metric, start_at, source) do update set
          end_at = excluded.end_at,
          day = excluded.day,
          value = excluded.value,
          unit = excluded.unit,
          origin = excluded.origin,
          extra = excluded.extra,
          received_at = excluded.received_at
      `;
      written += chunk.length;
    }
    return written;
  },
  async listHealthSamples(fromDay, toDay) {
    const rows = await sql()`
      select * from health_samples
      where user_id = ${u} and day >= ${fromDay}::date and day <= ${toDay}::date
      order by start_at
    `;
    return rows.map(
      (r) =>
        ({
          metric: String(r.metric),
          start: isoStamp(r.start_at),
          end: r.end_at ? isoStamp(r.end_at) : undefined,
          day: isoDay(r.day),
          value: n(r.value as number | string | null),
          unit: String(r.unit ?? ""),
          source: String(r.source ?? ""),
          origin: r.origin === "app" ? "app" : "health_auto_export",
          extra: jsonObject(r.extra),
        }) satisfies HealthSample,
    );
  },
  async recordHealthImport(row) {
    await sql()`
      insert into health_imports (user_id, origin, samples, workouts, days, warnings)
      values (${u}, ${row.origin}, ${row.samples}, ${row.workouts}, ${row.days}::text[], ${row.warnings.slice(0, 50)}::text[])
    `;
  },
  async lastHealthImport() {
    try {
      const rows = await sql()`
        select received_at, samples, workouts from health_imports
        where user_id = ${u}
        order by received_at desc, id desc limit 1
      `;
      const r = rows[0];
      return r ? { receivedAt: isoStamp(r.received_at), samples: Number(r.samples), workouts: Number(r.workouts) } : null;
    } catch (err) {
      if (isMissingRelation(err)) return null;
      throw err;
    }
  },
  async getScannedFood(barcode) {
    try {
      const rows = await sql()`select data, updated_at from scanned_foods where barcode = ${barcode} limit 1`;
      const row = rows[0];
      if (!row) return undefined;
      return sanitizeScannedFood({ ...(jsonObject(row.data) ?? {}), updatedAt: isoStamp(row.updated_at) }) ?? undefined;
    } catch (err) {
      if (isMissingRelation(err)) return undefined;
      throw err;
    }
  },
  async listScannedFoods(limit) {
    try {
      const rows = await sql()`select data, updated_at from scanned_foods order by updated_at desc limit ${limit}`;
      return rows
        .map((row) => sanitizeScannedFood({ ...(jsonObject(row.data) ?? {}), updatedAt: isoStamp(row.updated_at) }))
        .filter((f): f is ScannedFood => Boolean(f));
    } catch (err) {
      if (isMissingRelation(err)) return [];
      throw err;
    }
  },
  async putScannedFood(food) {
    const updatedAt = new Date().toISOString();
    const body = { ...food, updatedAt };
    await sql()`
      insert into scanned_foods (barcode, data, updated_at)
      values (${food.barcode}, ${JSON.stringify(body)}::jsonb, ${updatedAt})
      on conflict (barcode) do update set data = excluded.data, updated_at = excluded.updated_at
    `;
    return body;
  },
  async getDoc(key) {
    try {
      const rows = await sql()`select data, updated_at from plan_docs where user_id = ${u} and key = ${key} limit 1`;
      const row = rows[0];
      if (!row) return undefined;
      const data = jsonObject(row.data) ?? {};
      return { ...data, updatedAt: isoStamp(row.updated_at) };
    } catch (err) {
      // Before migration 009 runs, the plan screens still open with defaults.
      if (isMissingRelation(err)) return undefined;
      throw err;
    }
  },
  async putDoc(key, data) {
    const updatedAt = new Date().toISOString();
    const body = { ...data, updatedAt };
    await sql()`
      insert into plan_docs (user_id, key, data, updated_at)
      values (${u}, ${key}, ${JSON.stringify(body)}::jsonb, ${updatedAt})
      on conflict (user_id, key) do update set data = excluded.data, updated_at = excluded.updated_at
    `;
    return body;
  },
  async getSettings() {
    const rows = await sql()`select * from settings where id = ${settingsId} limit 1`;
    const row = rows[0];
    const defaults = defaultSettings();
    if (!row) return defaults;
    return {
      sportFocus: isSportId(String(row.sport_focus)) ? (row.sport_focus as SportId) : defaults.sportFocus,
      weeklySessionTarget: Number(row.weekly_session_target) || 3,
      calorieTarget: n(row.calorie_target as number | null) ?? defaults.calorieTarget,
      proteinTargetG: n(row.protein_target_g as number | null) ?? defaults.proteinTargetG,
      mealSplit: sanitizeSplit({
        desayuno: n(row.split_desayuno as number | null),
        almuerzo: n(row.split_almuerzo as number | null),
        cena: n(row.split_cena as number | null),
        merienda: n(row.split_merienda as number | null),
      }),
      splitScenario: isSplitScenario(String(row.split_scenario ?? ""))
        ? (row.split_scenario as AppSettings["splitScenario"])
        : defaults.splitScenario,
      weeklyBudgetRd: sanitizeBudgetRd(row.weekly_budget_rd),
      alcoholShopping: sanitizeAlcoholShopping(row.alcohol_shopping),
      ladleCups: sanitizeLadleCups(n(row.ladle_cups as number | string | null)) ?? defaults.ladleCups,
      updatedAt: isoStamp(row.updated_at),
    };
  },
  async updateSettings(patch) {
    const current = await self.getSettings();
    const next = {
      sportFocus: isSportId(patch.sportFocus) ? patch.sportFocus : current.sportFocus,
      weeklySessionTarget:
        patch.weeklySessionTarget != null && patch.weeklySessionTarget > 0
          ? Math.min(14, Math.round(patch.weeklySessionTarget))
          : current.weeklySessionTarget,
      calorieTarget:
        patch.calorieTarget != null && patch.calorieTarget > 800
          ? Math.min(4000, Math.round(patch.calorieTarget))
          : current.calorieTarget,
      proteinTargetG:
        patch.proteinTargetG != null && patch.proteinTargetG > 40
          ? Math.min(300, Math.round(patch.proteinTargetG))
          : current.proteinTargetG,
      mealSplit: patch.mealSplit ? sanitizeSplit(patch.mealSplit) : current.mealSplit,
      splitScenario: isSplitScenario(patch.splitScenario) ? patch.splitScenario : current.splitScenario,
      weeklyBudgetRd: patch.weeklyBudgetRd !== undefined ? sanitizeBudgetRd(patch.weeklyBudgetRd) : current.weeklyBudgetRd,
      alcoholShopping:
        patch.alcoholShopping !== undefined ? sanitizeAlcoholShopping(patch.alcoholShopping) : current.alcoholShopping,
      ladleCups: sanitizeLadleCups(patch.ladleCups) ?? current.ladleCups,
      updatedAt: new Date().toISOString(),
    };
    try {
      await sql()`
        insert into settings (
          id, sport_focus, weekly_session_target, calorie_target, protein_target_g,
          split_desayuno, split_almuerzo, split_cena, split_merienda,
          split_scenario, weekly_budget_rd, alcohol_shopping, updated_at
        )
        values (
          ${settingsId}, ${next.sportFocus}, ${next.weeklySessionTarget}, ${next.calorieTarget}, ${next.proteinTargetG},
          ${next.mealSplit.desayuno}, ${next.mealSplit.almuerzo}, ${next.mealSplit.cena}, ${next.mealSplit.merienda},
          ${next.splitScenario}, ${next.weeklyBudgetRd}, ${next.alcoholShopping}, ${next.updatedAt}
        )
        on conflict (id) do update set
          sport_focus = excluded.sport_focus,
          weekly_session_target = excluded.weekly_session_target,
          calorie_target = excluded.calorie_target,
          protein_target_g = excluded.protein_target_g,
          split_desayuno = excluded.split_desayuno,
          split_almuerzo = excluded.split_almuerzo,
          split_cena = excluded.split_cena,
          split_merienda = excluded.split_merienda,
          split_scenario = excluded.split_scenario,
          weekly_budget_rd = excluded.weekly_budget_rd,
          alcohol_shopping = excluded.alcohol_shopping,
          updated_at = excluded.updated_at
      `;
    } catch (err) {
      if (!isMissingColumn(err)) throw err;
      await sql()`
        insert into settings (
          id, sport_focus, weekly_session_target, calorie_target, protein_target_g,
          split_desayuno, split_almuerzo, split_cena, split_merienda, updated_at
        )
        values (
          ${settingsId}, ${next.sportFocus}, ${next.weeklySessionTarget}, ${next.calorieTarget}, ${next.proteinTargetG},
          ${next.mealSplit.desayuno}, ${next.mealSplit.almuerzo}, ${next.mealSplit.cena}, ${next.mealSplit.merienda},
          ${next.updatedAt}
        )
        on conflict (id) do update set
          sport_focus = excluded.sport_focus,
          weekly_session_target = excluded.weekly_session_target,
          calorie_target = excluded.calorie_target,
          protein_target_g = excluded.protein_target_g,
          split_desayuno = excluded.split_desayuno,
          split_almuerzo = excluded.split_almuerzo,
          split_cena = excluded.split_cena,
          split_merienda = excluded.split_merienda,
          updated_at = excluded.updated_at
      `;
    }
    if (patch.ladleCups !== undefined && sanitizeLadleCups(patch.ladleCups) != null) {
      try {
        await sql()`update settings set ladle_cups = ${next.ladleCups} where id = ${settingsId}`;
      } catch (err) {
        // Before migration 008 the column is missing: keep the rest of the settings working.
        if (!isMissingColumn(err)) throw err;
        next.ladleCups = current.ladleCups;
      }
    }
    return next;
  },
};
  return self;
}
