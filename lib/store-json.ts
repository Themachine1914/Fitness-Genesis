import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { HealthStore, StoreData } from "./types";
import { normalizeWorkout, workoutKey } from "./merge";
import { defaultSettings, isSportId } from "./sports";

const empty = (): StoreData => ({ logs: {}, workouts: [], meals: [], settings: defaultSettings() });

function filePath() {
  const dir = process.env.DATA_DIR || path.join(process.cwd(), ".data");
  return { dir, file: path.join(dir, "store.json") };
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

async function load(): Promise<StoreData> {
  const { file } = filePath();
  try {
    const raw = await readFile(/* turbopackIgnore: true */ file, "utf8");
    const parsed = JSON.parse(raw) as StoreData;
    return {
      logs: parsed.logs ?? {},
      workouts: (parsed.workouts ?? []).map(normalizeWorkout),
      meals: parsed.meals ?? [],
      settings: parsed.settings ?? defaultSettings(),
    };
  } catch {
    return empty();
  }
}

async function save(data: StoreData) {
  const { dir, file } = filePath();
  await mkdir(/* turbopackIgnore: true */ dir, { recursive: true });
  await writeFile(/* turbopackIgnore: true */ file, JSON.stringify(data, null, 2));
}

function inRange<T extends { date: string }>(rows: T[], from: string, to: string) {
  return rows.filter((r) => r.date >= from && r.date <= to).sort((a, b) => a.date.localeCompare(b.date));
}

export const jsonStore: HealthStore = {
  async getLog(date) {
    const data = await load();
    return data.logs[date];
  },
  async listLogs(from, to) {
    const data = await load();
    return inRange(Object.values(data.logs), from, to);
  },
  async upsertLog(log) {
    return enqueue(async () => {
      const data = await load();
      data.logs[log.date] = log;
      await save(data);
      return log;
    });
  },
  async listWorkouts(from, to) {
    const data = await load();
    return inRange(data.workouts, from, to);
  },
  async upsertWorkout(workout) {
    return enqueue(async () => {
      const data = await load();
      const key = workoutKey(workout);
      const idx = data.workouts.findIndex((w) => workoutKey(w) === key || w.id === workout.id);
      if (idx >= 0) {
        data.workouts[idx] = { ...data.workouts[idx], ...workout, id: data.workouts[idx].id };
        await save(data);
        return data.workouts[idx];
      }
      data.workouts.push(workout);
      await save(data);
      return workout;
    });
  },
  async deleteWorkout(id) {
    return enqueue(async () => {
      const data = await load();
      data.workouts = data.workouts.filter((w) => w.id !== id);
      await save(data);
    });
  },
  async listMeals(from, to) {
    const data = await load();
    return inRange(data.meals, from, to);
  },
  async addMeal(meal) {
    return enqueue(async () => {
      const data = await load();
      data.meals.push(meal);
      await save(data);
      return meal;
    });
  },
  async deleteMeal(id) {
    return enqueue(async () => {
      const data = await load();
      data.meals = data.meals.filter((m) => m.id !== id);
      await save(data);
    });
  },
  async getSettings() {
    const data = await load();
    return data.settings ?? defaultSettings();
  },
  async updateSettings(patch) {
    return enqueue(async () => {
      const data = await load();
      const current = data.settings ?? defaultSettings();
      const next = {
        ...current,
        sportFocus: isSportId(patch.sportFocus) ? patch.sportFocus : current.sportFocus,
        weeklySessionTarget:
          patch.weeklySessionTarget != null && patch.weeklySessionTarget > 0
            ? Math.min(14, Math.round(patch.weeklySessionTarget))
            : current.weeklySessionTarget,
        updatedAt: new Date().toISOString(),
      };
      data.settings = next;
      await save(data);
      return next;
    });
  },
};
