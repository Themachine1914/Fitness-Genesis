import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isSplitScenario, sanitizeSplit } from "./day-plans";
import { dedupeSamples, sampleKey } from "./health-import";
import { normalizeWorkout, workoutKey } from "./merge";
import { sanitizeLadleCups } from "./portions";
import { sanitizeAlcoholShopping, sanitizeBudgetRd } from "./products";
import { defaultSettings, isSportId } from "./sports";
import type { HealthStore, MenuPref, ShoppingCheck, StoreData } from "./types";

const empty = (): StoreData => ({
  logs: {},
  workouts: [],
  meals: [],
  plannedMeals: [],
  dayFood: {},
  menuPrefs: {},
  shoppingChecks: [],
  settings: defaultSettings(),
});

function dataDir() {
  return process.env.DATA_DIR || path.join(process.cwd(), ".data");
}

/** One file per person; Genesis keeps the original store.json. */
function fileFor(userId: string) {
  const safe = userId.replace(/[^a-z0-9_-]/gi, "");
  return path.join(dataDir(), safe === "genesis" ? "store.json" : `store-${safe}.json`);
}

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function load(file: string): Promise<StoreData> {
  try {
    const raw = await readFile(/* turbopackIgnore: true */ file, "utf8");
    const parsed = JSON.parse(raw) as StoreData;
    return {
      logs: parsed.logs ?? {},
      workouts: (parsed.workouts ?? []).map(normalizeWorkout),
      meals: parsed.meals ?? [],
      plannedMeals: parsed.plannedMeals ?? [],
      dayFood: parsed.dayFood ?? {},
      menuPrefs: parsed.menuPrefs ?? {},
      shoppingChecks: parsed.shoppingChecks ?? [],
      healthSamples: parsed.healthSamples ?? [],
      healthImports: parsed.healthImports ?? [],
      docs: parsed.docs ?? {},
      scannedFoods: parsed.scannedFoods ?? {},
      settings: {
        ...defaultSettings(),
        ...parsed.settings,
        mealSplit: {
          ...defaultSettings().mealSplit,
          ...parsed.settings?.mealSplit,
        },
        splitScenario: isSplitScenario(parsed.settings?.splitScenario)
          ? parsed.settings.splitScenario
          : defaultSettings().splitScenario,
        weeklyBudgetRd: sanitizeBudgetRd(parsed.settings?.weeklyBudgetRd),
        alcoholShopping: sanitizeAlcoholShopping(parsed.settings?.alcoholShopping),
        ladleCups: sanitizeLadleCups(parsed.settings?.ladleCups) ?? defaultSettings().ladleCups,
      },
    };
  } catch {
    return empty();
  }
}

async function save(file: string, data: StoreData) {
  await mkdir(/* turbopackIgnore: true */ dataDir(), { recursive: true });
  await writeFile(/* turbopackIgnore: true */ file, JSON.stringify(data, null, 2));
}

function inRange<T extends { date: string }>(rows: T[], from: string, to: string) {
  return rows.filter((r) => r.date >= from && r.date <= to).sort((a, b) => a.date.localeCompare(b.date));
}

export function jsonStoreFor(u: string): HealthStore {
  // Resolved on every call so DATA_DIR can change (tests).
  const self: HealthStore = {
  async getLog(date) {
    const data = await load(fileFor(u));
    return data.logs[date];
  },
  async listLogs(from, to) {
    const data = await load(fileFor(u));
    return inRange(Object.values(data.logs), from, to);
  },
  async upsertLog(log) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      data.logs[log.date] = log;
      await save(fileFor(u), data);
      return log;
    });
  },
  async listWorkouts(from, to) {
    const data = await load(fileFor(u));
    return inRange(data.workouts, from, to);
  },
  async upsertWorkout(workout) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      const key = workoutKey(workout);
      const idx = data.workouts.findIndex(
        (w) =>
          workoutKey(w) === key ||
          w.id === workout.id ||
          Boolean(workout.start && w.start && w.start === workout.start),
      );
      if (idx >= 0) {
        data.workouts[idx] = { ...data.workouts[idx], ...workout, id: data.workouts[idx].id };
        await save(fileFor(u), data);
        return data.workouts[idx];
      }
      data.workouts.push(workout);
      await save(fileFor(u), data);
      return workout;
    });
  },
  async deleteWorkout(id) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      data.workouts = data.workouts.filter((w) => w.id !== id && w.externalId !== id);
      await save(fileFor(u), data);
    });
  },
  async listMeals(from, to) {
    const data = await load(fileFor(u));
    return inRange(data.meals, from, to);
  },
  async addMeal(meal) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      data.meals.push(meal);
      await save(fileFor(u), data);
      return meal;
    });
  },
  async updateMeal(meal) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      data.meals = data.meals.map((m) => (m.id === meal.id ? { ...m, ...meal } : m));
      await save(fileFor(u), data);
      return meal;
    });
  },
  async deleteMeal(id) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      data.meals = data.meals.filter((m) => m.id !== id);
      await save(fileFor(u), data);
    });
  },
  async listPlanned(from, to) {
    const data = await load(fileFor(u));
    return inRange(data.plannedMeals ?? [], from, to);
  },
  async addPlanned(plan) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      data.plannedMeals = data.plannedMeals ?? [];
      data.plannedMeals.push(plan);
      await save(fileFor(u), data);
      return plan;
    });
  },
  async deletePlanned(id) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      data.plannedMeals = (data.plannedMeals ?? []).filter((p) => p.id !== id);
      await save(fileFor(u), data);
    });
  },
  async replacePlannedMeals(date, mealTypes, meals) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      const keep = (data.plannedMeals ?? []).filter((p) => p.date !== date || !mealTypes.includes(p.mealType));
      data.plannedMeals = [...keep, ...meals];
      await save(fileFor(u), data);
      return meals;
    });
  },
  async getDayFood(date) {
    const data = await load(fileFor(u));
    const row = data.dayFood?.[date];
    if (!row) return undefined;
    return {
      ...row,
      splitScenario: isSplitScenario(row.splitScenario) ? row.splitScenario : null,
    };
  },
  async upsertDayFood(row) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      data.dayFood = data.dayFood ?? {};
      data.dayFood[row.date] = row;
      await save(fileFor(u), data);
      return row;
    });
  },
  async getPrefs() {
    const data = await load(fileFor(u));
    return data.menuPrefs ?? {};
  },
  async listShoppingChecks(rangeStart, weeks) {
    const data = await load(fileFor(u));
    return (data.shoppingChecks ?? []).filter((c) => c.rangeStart === rangeStart && c.weeks === weeks);
  },
  async upsertShoppingCheck(row) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      data.shoppingChecks = data.shoppingChecks ?? [];
      const idx = data.shoppingChecks.findIndex(
        (c) => c.productId === row.productId && c.rangeStart === row.rangeStart && c.weeks === row.weeks,
      );
      const next: ShoppingCheck = { ...row, updatedAt: new Date().toISOString() };
      if (idx >= 0) data.shoppingChecks[idx] = next;
      else data.shoppingChecks.push(next);
      await save(fileFor(u), data);
      return next;
    });
  },
  async recordPref(itemId, kind) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      data.menuPrefs = data.menuPrefs ?? {};
      const cur: MenuPref = data.menuPrefs[itemId] ?? {
        menuItemId: itemId,
        picks: 0,
        swapsIn: 0,
        swapsOut: 0,
      };
      if (kind === "pick") cur.picks += 1;
      if (kind === "swapIn") cur.swapsIn += 1;
      if (kind === "swapOut") cur.swapsOut += 1;
      data.menuPrefs[itemId] = cur;
      await save(fileFor(u), data);
      return cur;
    });
  },
  async upsertHealthSamples(samples) {
    if (!samples.length) return 0;
    return enqueue(async () => {
      const data = await load(fileFor(u));
      const rows = new Map((data.healthSamples ?? []).map((r) => [sampleKey(r), r]));
      for (const sample of dedupeSamples(samples)) rows.set(sampleKey(sample), sample);
      data.healthSamples = [...rows.values()];
      await save(fileFor(u), data);
      return samples.length;
    });
  },
  async listHealthSamples(fromDay, toDay) {
    const data = await load(fileFor(u));
    return (data.healthSamples ?? [])
      .filter((r) => r.day >= fromDay && r.day <= toDay)
      .sort((a, b) => a.start.localeCompare(b.start));
  },
  async recordHealthImport(row) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      data.healthImports = [...(data.healthImports ?? []), { ...row, receivedAt: new Date().toISOString() }].slice(-200);
      await save(fileFor(u), data);
    });
  },
  async lastHealthImport() {
    const last = (await load(fileFor(u))).healthImports?.at(-1);
    return last ? { receivedAt: last.receivedAt, samples: last.samples, workouts: last.workouts } : null;
  },
  async getScannedFood(barcode) {
    const data = await load(fileFor(u));
    const f = data.scannedFoods?.[barcode];
    return f ? { ...f } : undefined;
  },
  async listScannedFoods(limit) {
    const data = await load(fileFor(u));
    return Object.values(data.scannedFoods ?? {})
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      .slice(0, limit);
  },
  async putScannedFood(food) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      const body = { ...food, updatedAt: new Date().toISOString() };
      data.scannedFoods = { ...(data.scannedFoods ?? {}), [food.barcode]: body };
      await save(fileFor(u), data);
      return body;
    });
  },
  async getDoc(key) {
    const data = await load(fileFor(u));
    const doc = data.docs?.[key];
    return doc ? { ...doc } : undefined;
  },
  async putDoc(key, doc) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      const body = { ...doc, updatedAt: new Date().toISOString() };
      data.docs = { ...(data.docs ?? {}), [key]: body };
      await save(fileFor(u), data);
      return body;
    });
  },
  async getSettings() {
    const data = await load(fileFor(u));
    return data.settings ?? defaultSettings();
  },
  async updateSettings(patch) {
    return enqueue(async () => {
      const data = await load(fileFor(u));
      const current = data.settings ?? defaultSettings();
      const next = {
        ...current,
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
        ladleCups: sanitizeLadleCups(patch.ladleCups) ?? current.ladleCups ?? defaultSettings().ladleCups,
        updatedAt: new Date().toISOString(),
      };
      data.settings = next;
      await save(fileFor(u), data);
      return next;
    });
  },
};
  return self;
}

/** Genesis's store (kept for tests and old callers). */
export const jsonStore = jsonStoreFor("genesis");
