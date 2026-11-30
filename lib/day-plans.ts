import { FOOD_DEFAULTS, MEAL_SPLIT_PCT, type MealSplitPct, type MealType } from "./plan";
import { isGymDay } from "./stats";
import { groupDef, isHomeCookDay, itemsInGroup, menuItemById, type MenuGroupId, type MenuItem } from "./menu";
import type { MenuPref, PlannedMeal } from "./types";
import { nid, round1 } from "./utils";

export const DAY_PLAN_STYLES = [
  { id: "criollo", label: "Criollo", hint: "Casa: pollo, moro, víveres, sopa. Encaja lun/jue." },
  { id: "proteina", label: "Alto en proteína", hint: "Pechuga, pescado, yogurt, batida. Apunta a 180 g." },
  { id: "ligero", label: "Ligero / rápido", hint: "Plancha, ensaladas, omelette. Poco fogón." },
] as const;

export type DayPlanStyleId = (typeof DAY_PLAN_STYLES)[number]["id"];

export type PlanSlot = "desayuno" | "almuerzo" | "cena" | "merienda";

export type ScaledMeal = {
  group: MenuGroupId;
  mealType: MealType;
  label: string;
  menuItemId: string;
  name: string;
  portion: string;
  calories: number;
  proteinG: number;
  scale: number;
  lowSodium: boolean;
};

export type GeneratedDayPlan = {
  id: DayPlanStyleId;
  label: string;
  hint: string;
  meals: ScaledMeal[];
  calories: number;
  proteinG: number;
};

const SCALE_MIN = 0.7;
const SCALE_MAX = 1.5;

const CRIOLLO = new Set([
  "des-huevos-viveres",
  "des-avena",
  "des-huevos-queso",
  "alm-pollo-arroz-habichuelas",
  "alm-moro-controlado",
  "alm-sancocho-porcion",
  "alm-res-magra",
  "alm-pescado-plancha",
  "cen-sopa-pollo",
  "cen-pollo-medio-arroz",
  "cen-pescado-horno",
  "cen-pechuga-vegetales",
  "mer-huevos-duros",
  "mer-queso-pepino",
  "mer-cafe-pan",
]);

const LIGERO = new Set([
  "des-yogurt-griego",
  "des-claras-aguacate",
  "des-avena",
  "des-batida-proteina",
  "alm-pescado-plancha",
  "alm-atun-ensalada",
  "alm-ensalada-pollo-yogurt",
  "cen-omelette-claras",
  "cen-tortilla-vegetales",
  "cen-ensalada-atun-huevo",
  "cen-pescado-horno",
  "mer-yogurt",
  "mer-fruta-almendras",
  "mer-proteina-agua",
  "mer-zanahoria-hummus",
]);

export function isDayPlanStyle(value: string | null | undefined): value is DayPlanStyleId {
  return Boolean(value && DAY_PLAN_STYLES.some((s) => s.id === value));
}

export function sanitizeSplit(raw?: Partial<MealSplitPct> | null): MealSplitPct {
  const fallback = MEAL_SPLIT_PCT;
  const next = {
    desayuno: clampPct(raw?.desayuno, fallback.desayuno),
    almuerzo: clampPct(raw?.almuerzo, fallback.almuerzo),
    cena: clampPct(raw?.cena, fallback.cena),
    merienda: clampPct(raw?.merienda, fallback.merienda),
  };
  const sum = next.desayuno + next.almuerzo + next.cena + next.merienda;
  if (sum === 100) return next;
  const f = 100 / (sum || 1);
  const desayuno = Math.round(next.desayuno * f);
  const almuerzo = Math.round(next.almuerzo * f);
  const merienda = Math.round(next.merienda * f);
  let cena = 100 - desayuno - almuerzo - merienda;
  if (cena < 5) cena = 5;
  return { desayuno, almuerzo, cena, merienda };
}

function clampPct(n: number | undefined, fallback: number) {
  if (n == null || !Number.isFinite(n)) return fallback;
  return Math.min(60, Math.max(5, Math.round(n)));
}

export function planSlots(date: string): PlanSlot[] {
  const slots: PlanSlot[] = ["desayuno", "almuerzo", "cena"];
  if (isGymDay(date)) slots.splice(2, 0, "merienda");
  return slots;
}

export function slotBudgets(calorieTarget: number, split: MealSplitPct, date: string) {
  const slots = planSlots(date);
  const sum = slots.reduce((s, k) => s + split[k], 0) || 1;
  const budgets: Record<PlanSlot, number> = {
    desayuno: 0,
    almuerzo: 0,
    cena: 0,
    merienda: 0,
  };
  let used = 0;
  slots.forEach((slot, i) => {
    if (i === slots.length - 1) {
      budgets[slot] = Math.max(80, Math.round(calorieTarget - used));
    } else {
      const b = Math.round((calorieTarget * split[slot]) / sum);
      budgets[slot] = b;
      used += b;
    }
  });
  return { slots, budgets };
}

export function scaleItem(item: MenuItem, budgetKcal: number): ScaledMeal {
  const scale = clamp(budgetKcal / Math.max(item.calories, 1), SCALE_MIN, SCALE_MAX);
  const rounded = Math.round(scale * 20) / 20;
  const def = groupDef(item.group);
  return {
    group: item.group,
    mealType: def.mealType,
    label: def.label,
    menuItemId: item.id,
    name: item.name,
    portion: portionWithScale(item.portion, rounded),
    calories: Math.round(item.calories * rounded),
    proteinG: round1(item.proteinG * rounded),
    scale: rounded,
    lowSodium: item.lowSodium,
  };
}

function portionWithScale(portion: string, scale: number) {
  if (Math.abs(scale - 1) < 0.03) return portion;
  return `${Math.round(scale * 100)}% de: ${portion}`;
}

function clamp(n: number, a: number, b: number) {
  return Math.min(b, Math.max(a, n));
}

export function prefRank(id: string, prefs: Record<string, MenuPref> = {}) {
  const p = prefs[id];
  if (!p) return 0;
  return p.picks * 3 + p.swapsIn * 2 - p.swapsOut;
}

function styleScore(item: MenuItem, style: DayPlanStyleId, home: boolean) {
  const density = (item.proteinG / Math.max(item.calories, 1)) * 100;
  if (style === "criollo") {
    return (
      (CRIOLLO.has(item.id) ? 24 : 0) +
      (item.homeCook ? 14 : 0) +
      (home && item.homeCook ? 8 : 0) +
      (item.lowSodium ? 6 : 0) +
      density
    );
  }
  if (style === "proteina") {
    return item.proteinG * 1.4 + density * 6 + (item.lowSodium ? 4 : 0);
  }
  return (
    (LIGERO.has(item.id) ? 22 : 0) +
    (item.calories < 400 ? 12 : 0) +
    (item.lowSodium ? 10 : 0) +
    density * 2 -
    item.calories / 35
  );
}

function boostProtein(meals: ScaledMeal[], proteinTarget: number, budgets: Record<PlanSlot, number>) {
  let protein = meals.reduce((s, m) => s + m.proteinG, 0);
  if (protein >= proteinTarget) return meals;
  const ordered = [...meals].sort(
    (a, b) => b.proteinG / Math.max(b.calories, 1) - a.proteinG / Math.max(a.calories, 1),
  );
  for (const m of ordered) {
    if (protein >= proteinTarget) break;
    const item = menuItemById(m.menuItemId);
    if (!item) continue;
    const budget = budgets[m.group as PlanSlot] ?? m.calories;
    const need = (proteinTarget - protein + m.proteinG) / Math.max(item.proteinG, 1);
    const next = scaleItem(item, item.calories * Math.min(SCALE_MAX, Math.max(m.scale, need)));
    if (next.calories > budget * 1.22) continue;
    protein += next.proteinG - m.proteinG;
    Object.assign(m, next);
  }
  return meals;
}

export function generateDayPlans(opts: {
  date: string;
  calorieTarget: number;
  proteinTarget?: number;
  split?: MealSplitPct;
  prefs?: Record<string, MenuPref>;
  homeCook?: boolean;
}): GeneratedDayPlan[] {
  const proteinTarget = opts.proteinTarget ?? FOOD_DEFAULTS.proteinTargetG;
  const split = sanitizeSplit(opts.split);
  const prefs = opts.prefs ?? {};
  const home = opts.homeCook ?? isHomeCookDay(opts.date);
  const { slots, budgets } = slotBudgets(opts.calorieTarget, split, opts.date);
  const taken = new Set<string>();

  return DAY_PLAN_STYLES.map((style) => {
    const meals: ScaledMeal[] = [];
    for (const slot of slots) {
      const candidates = itemsInGroup(slot);
      const scored = candidates.map((item) => ({
        item,
        score: styleScore(item, style.id, home) + prefRank(item.id, prefs) * 4 - (taken.has(item.id) ? 45 : 0),
      }));
      scored.sort((a, b) => b.score - a.score);
      const item = scored[0]?.item ?? candidates[0]!;
      taken.add(item.id);
      meals.push(scaleItem(item, budgets[slot] ?? 400));
    }
    boostProtein(meals, proteinTarget, budgets);
    return {
      id: style.id,
      label: style.label,
      hint: style.hint,
      meals,
      calories: meals.reduce((s, m) => s + m.calories, 0),
      proteinG: round1(meals.reduce((s, m) => s + m.proteinG, 0)),
    };
  });
}

export function similarSwaps(
  meal: Pick<ScaledMeal, "group" | "menuItemId" | "calories">,
  prefs: Record<string, MenuPref> = {},
): ScaledMeal[] {
  const budget = meal.calories;
  return itemsInGroup(meal.group)
    .filter((i) => i.id !== meal.menuItemId)
    .map((item) => {
      const scaled = scaleItem(item, budget);
      const kcalDiff = Math.abs(scaled.calories - budget) / Math.max(budget, 1);
      return {
        scaled,
        kcalDiff,
        score: prefRank(item.id, prefs) * 3 + item.proteinG - kcalDiff * 80 + (item.lowSodium ? 6 : 0),
      };
    })
    .filter((x) => x.kcalDiff <= 0.28)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => x.scaled);
}

export function scaledToPlanned(date: string, meal: ScaledMeal, style: string): PlannedMeal {
  return {
    id: nid("plan"),
    date,
    mealType: meal.mealType,
    menuItemId: meal.menuItemId,
    name: meal.name,
    portion: meal.portion,
    calories: meal.calories,
    proteinG: meal.proteinG,
    scale: meal.scale,
    lowSodium: meal.lowSodium,
    dayStyle: style,
    createdAt: new Date().toISOString(),
  };
}

export const DAY_MEAL_TYPES: MealType[] = ["desayuno", "almuerzo", "merienda", "cena"];
