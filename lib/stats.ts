import { PLAN } from "./plan";
import { addDays, daysBetween, eachDate, startOfWeekMonday, weekdayMon0 } from "./dates";
import type { DailyLog, Meal, Workout } from "./types";

export type BpFlag = "ok" | "high" | "crisis";

export function bpFlag(sys?: number, dia?: number): BpFlag {
  if (sys == null || dia == null) return "ok";
  if (sys >= 180 || dia >= 120) return "crisis";
  if (sys >= 140 || dia >= 90) return "high";
  return "ok";
}

export function mealTotals(meals: Meal[]) {
  return meals.reduce(
    (acc, m) => {
      acc.calories += m.calories;
      acc.proteinG += m.proteinG;
      acc.carbsG += m.carbsG;
      acc.fatG += m.fatG;
      acc.sodiumMg += m.sodiumMg;
      return acc;
    },
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, sodiumMg: 0 },
  );
}

export function dayNutrition(log: DailyLog | undefined, meals: Meal[]) {
  const fromMeals = mealTotals(meals);
  return {
    calories: log?.caloriesManual ?? fromMeals.calories,
    proteinG: log?.proteinManualG ?? fromMeals.proteinG,
    carbsG: fromMeals.carbsG,
    fatG: fromMeals.fatG,
    sodiumMg: fromMeals.sodiumMg,
    fromMeals,
    usedManual: log?.caloriesManual != null || log?.proteinManualG != null,
  };
}

export function loggingStreak(datesLogged: Set<string>, today: string, startDate: string = PLAN.startDate): number {
  let streak = 0;
  let cursor = today;
  let missed = 0;
  for (let i = 0; i < 120; i++) {
    if (datesLogged.has(cursor)) {
      streak += 1;
      missed = 0;
    } else {
      missed += 1;
      if (missed >= 2) break;
    }
    cursor = addDays(cursor, -1);
    if (cursor < startDate) break;
  }
  return streak;
}

export function neverFailTwice(datesLogged: Set<string>, today: string, startDate: string = PLAN.startDate): {
  ok: boolean;
  missedYesterday: boolean;
} {
  const yesterday = addDays(today, -1);
  const missedToday = !datesLogged.has(today);
  const missedYesterday = yesterday >= startDate && !datesLogged.has(yesterday);
  return { ok: !(missedToday && missedYesterday), missedYesterday };
}

export function weightProjection(
  date: string,
  lbPerWeek: number,
  g: { startDate: string; startWeightLb: number } = PLAN,
): number {
  const weeks = daysBetween(g.startDate, date) / 7;
  return g.startWeightLb - lbPerWeek * weeks;
}

export function weekWorkouts(workouts: Workout[], today: string, target = 3) {
  const start = startOfWeekMonday(today);
  const end = addDays(start, 6);
  const done = workouts.filter((w) => w.date >= start && w.date <= end);
  return { start, end, done, target };
}

export function weekAlcohol(logs: DailyLog[], today: string) {
  const start = startOfWeekMonday(today);
  const end = addDays(start, 6);
  const drinks = logs
    .filter((l) => l.date >= start && l.date <= end)
    .reduce((s, l) => s + (l.alcoholDrinks ?? 0), 0);
  return { start, end, drinks };
}

export function sleepAverage(logs: DailyLog[], days: number, today: string) {
  const from = addDays(today, -(days - 1));
  const vals = logs
    .filter((l) => l.date >= from && l.date <= today && l.sleepHours != null)
    .map((l) => l.sleepHours as number);
  if (!vals.length) return { avg: null as number | null, n: 0 };
  return { avg: vals.reduce((a, b) => a + b, 0) / vals.length, n: vals.length };
}

export function isGymDay(date: string, gymDays: readonly number[] = PLAN.gymDays): boolean {
  const dow = weekdayMon0(date) + 1; // 1=Mon
  return gymDays.includes(dow);
}

export function isDayLogged(log?: DailyLog, mealCount = 0, workoutCount = 0): boolean {
  if (mealCount > 0 || workoutCount > 0) return true;
  if (!log) return false;
  return (
    log.weightLb != null ||
    log.waistIn != null ||
    log.bpSystolic != null ||
    log.sleepHours != null ||
    log.bedtime != null ||
    log.steps != null ||
    log.restingHr != null ||
    log.hrvMs != null ||
    log.mood != null ||
    log.stress != null ||
    log.hunger != null ||
    Boolean(log.notes) ||
    log.alcoholDrinks != null ||
    log.activeCalories != null
  );
}

export function loggedDateSet(logs: DailyLog[], meals: Meal[], workouts: Workout[]): Set<string> {
  const dates = new Set<string>();
  const mealsByDate = countByDate(meals);
  const workoutsByDate = countByDate(workouts);
  for (const log of logs) {
    if (isDayLogged(log, mealsByDate.get(log.date) ?? 0, workoutsByDate.get(log.date) ?? 0)) {
      dates.add(log.date);
    }
  }
  for (const m of meals) dates.add(m.date);
  for (const w of workouts) dates.add(w.date);
  return dates;
}

function countByDate(rows: { date: string }[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) map.set(row.date, (map.get(row.date) ?? 0) + 1);
  return map;
}

export function chartDates(today: string, g: { startDate: string; endDate: string } = PLAN) {
  return eachDate(g.startDate, today < g.endDate ? today : g.endDate);
}
