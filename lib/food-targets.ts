import { addDays } from "./dates";
import { PLAN } from "./plan";
import { OWNER_GOALS, type Goals } from "./goals";
import type { DailyLog } from "./types";

export type TargetSuggestion = {
  /** False when something needed is missing (see `missing`). */
  ready: boolean;
  missing: string[];
  weightLb: number;
  heightCm: number | null;
  age: number;
  avgActiveKcal: number | null;
  activeDays: number;
  restKcal: number | null;
  dayKcal: number | null;
  deficitKcal: number;
  calorieTarget: number | null;
  proteinTargetG: number;
  /** Actual weight change over the last 4 weeks, lb per week (negative = losing). */
  trendLbPerWeek: number | null;
  trendDays: number;
  /** True when the target was raised to not go below resting burn. */
  flooredAtRest: boolean;
};

const LB_PER_KG = 2.20462;
const KCAL_PER_LB = 3500;
/** Digestion and the small stuff the watch does not count. */
const TEF = 0.1;
/** Grams of protein per lb of goal weight. */
const PROTEIN_PER_GOAL_LB = 0.75;

const round = (n: number, step: number) => Math.round(n / step) * step;

/** Mifflin-St Jeor: resting burn per day. */
export function restingKcal(weightLb: number, heightCm: number, age: number, sex: "male" | "female" = "male") {
  return 10 * (weightLb / LB_PER_KG) + 6.25 * heightCm - 5 * age + (sex === "female" ? -161 : 5);
}

function latestWeight(logs: DailyLog[]) {
  for (let i = logs.length - 1; i >= 0; i--) {
    if (logs[i].weightLb != null) return logs[i].weightLb!;
  }
  return null;
}

/** Slope of weight over time (least squares), lb per week. Needs 2+ weigh-ins 7+ days apart. */
export function weightTrend(logs: DailyLog[]) {
  const pts = logs
    .filter((l) => l.weightLb != null)
    .map((l) => ({ t: Date.parse(`${l.date}T12:00:00Z`) / 86400000, w: l.weightLb! }));
  if (pts.length < 2) return { lbPerWeek: null, days: 0 };
  const days = Math.round(pts[pts.length - 1].t - pts[0].t);
  if (days < 7) return { lbPerWeek: null, days };
  const mt = pts.reduce((s, p) => s + p.t, 0) / pts.length;
  const mw = pts.reduce((s, p) => s + p.w, 0) / pts.length;
  const num = pts.reduce((s, p) => s + (p.t - mt) * (p.w - mw), 0);
  const den = pts.reduce((s, p) => s + (p.t - mt) ** 2, 0);
  if (!den) return { lbPerWeek: null, days };
  return { lbPerWeek: Math.round((num / den) * 7 * 10) / 10, days };
}

/**
 * Suggested daily kcal and protein, from his real data:
 * resting burn (weight, height, age) + average active kcal from Health (last 14 days)
 * + 10% digestion, minus the deficit for the middle of his 1–1.5 lb/week band.
 * Never below resting burn.
 */
export function suggestFoodTargets(opts: {
  today: string;
  logs: DailyLog[];
  heightCm: number | null;
  goals?: Goals;
}): TargetSuggestion {
  const g = opts.goals ?? OWNER_GOALS;
  const age = g.age;
  const weightLb = latestWeight(opts.logs) ?? g.startWeightLb;
  const recentFrom = addDays(opts.today, -13);
  const recent = opts.logs.filter((l) => l.date >= recentFrom && l.date <= opts.today);
  // Today is partial: leave it out of the average.
  const active = recent
    .filter((l) => l.date < opts.today && l.activeCalories != null && l.activeCalories > 0)
    .map((l) => l.activeCalories!);
  const avgActiveKcal = active.length ? Math.round(active.reduce((a, b) => a + b, 0) / active.length) : null;
  const trendFrom = addDays(opts.today, -27);
  const trend = weightTrend(opts.logs.filter((l) => l.date >= trendFrom && l.date <= opts.today));

  const mid = (PLAN.lossBandLbPerWeek[0] + PLAN.lossBandLbPerWeek[1]) / 2;
  const deficitKcal = Math.round((mid * KCAL_PER_LB) / 7);
  const proteinTargetG = round(g.goalWeightLb * PROTEIN_PER_GOAL_LB, 5);

  const missing: string[] = [];
  if (!opts.heightCm) missing.push("tu estatura");
  if (avgActiveKcal == null) missing.push("días con energía activa de Salud");

  const base: TargetSuggestion = {
    ready: false,
    missing,
    weightLb,
    heightCm: opts.heightCm,
    age,
    avgActiveKcal,
    activeDays: active.length,
    restKcal: null,
    dayKcal: null,
    deficitKcal,
    calorieTarget: null,
    proteinTargetG,
    trendLbPerWeek: trend.lbPerWeek,
    trendDays: trend.days,
    flooredAtRest: false,
  };
  if (!opts.heightCm) return base;

  const restKcal = Math.round(restingKcal(weightLb, opts.heightCm, age, g.sex));
  const dayKcal = Math.round((restKcal + (avgActiveKcal ?? 0)) * (1 + TEF));
  let calorieTarget = round(dayKcal - deficitKcal, 50);
  let flooredAtRest = false;
  if (calorieTarget < restKcal) {
    calorieTarget = round(restKcal, 50);
    flooredAtRest = true;
  }
  return {
    ...base,
    ready: avgActiveKcal != null,
    restKcal,
    dayKcal,
    calorieTarget,
    flooredAtRest,
  };
}
