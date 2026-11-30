import catalog from "../data/menu.json";
import { FOOD_DEFAULTS, type MealType } from "./plan";
import { weekdayMon0 } from "./dates";
import { isGymDay } from "./stats";
import type { Meal, PlannedMeal } from "./types";

export const MENU_GROUPS = [
  { id: "desayuno", label: "Desayuno", mealType: "desayuno" as MealType },
  { id: "almuerzo", label: "Almuerzo", mealType: "almuerzo" as MealType },
  { id: "cena", label: "Cena", mealType: "cena" as MealType },
  { id: "merienda", label: "Merienda / pre-gym", mealType: "merienda" as MealType },
  { id: "bebidas", label: "Bebidas", mealType: "otro" as MealType },
  { id: "alcohol", label: "Alcohol (opciones bajas)", mealType: "otro" as MealType },
  { id: "fuera", label: "Comer fuera / BBQ familiar", mealType: "otro" as MealType },
] as const;

export type MenuGroupId = (typeof MENU_GROUPS)[number]["id"];

export type MenuIngredient = {
  productId: string;
  qty: number;
};

export type MenuItem = {
  id: string;
  group: MenuGroupId;
  name: string;
  portion: string;
  calories: number;
  proteinG: number;
  carbsG?: number;
  lowSodium: boolean;
  homeCook?: boolean;
  notes?: string;
  tags?: ("criollo" | "ligero")[];
  ingredients?: MenuIngredient[];
};

export type MenuSuggestion = {
  group: MenuGroupId;
  mealType: MealType;
  label: string;
  item: MenuItem;
};

const SLOT_WEIGHT: Record<string, number> = {
  desayuno: 0.25,
  almuerzo: 0.4,
  merienda: 0.1,
  cena: 0.25,
};

export function menuNotes() {
  return catalog.notes;
}

export function menuItems(): MenuItem[] {
  return catalog.items as MenuItem[];
}

export function menuItemById(id: string): MenuItem | undefined {
  return menuItems().find((item) => item.id === id);
}

export function itemsInGroup(group: MenuGroupId): MenuItem[] {
  return menuItems().filter((item) => item.group === group);
}

export function groupDef(id: MenuGroupId) {
  return MENU_GROUPS.find((g) => g.id === id) ?? MENU_GROUPS[0];
}

export function isHomeCookDay(date: string): boolean {
  const d = weekdayMon0(date);
  return d === 0 || d === 3;
}

export function mealSlots(date: string): MenuGroupId[] {
  const slots: MenuGroupId[] = ["desayuno", "almuerzo", "cena"];
  if (isGymDay(date)) slots.splice(2, 0, "merienda");
  return slots;
}

export function committedNutrition(
  eaten: Pick<Meal, "mealType" | "calories" | "proteinG">[],
  planned: Pick<PlannedMeal, "mealType" | "calories" | "proteinG">[],
) {
  const eatenTypes = new Set(eaten.map((m) => m.mealType));
  let calories = 0;
  let proteinG = 0;
  for (const m of eaten) {
    calories += m.calories;
    proteinG += m.proteinG;
  }
  for (const m of planned) {
    if (!eatenTypes.has(m.mealType)) {
      calories += m.calories;
      proteinG += m.proteinG;
    }
  }
  return { calories, proteinG };
}

export function suggestForDay(opts: {
  date: string;
  eaten: Pick<Meal, "mealType" | "calories" | "proteinG">[];
  planned: Pick<PlannedMeal, "mealType" | "calories" | "proteinG">[];
  calorieTarget?: number;
  proteinTarget?: number;
}): MenuSuggestion[] {
  const calorieTarget = opts.calorieTarget ?? FOOD_DEFAULTS.calorieTarget;
  const proteinTarget = opts.proteinTarget ?? FOOD_DEFAULTS.proteinTargetG;
  const filled = new Set([
    ...opts.eaten.map((m) => m.mealType),
    ...opts.planned.map((m) => m.mealType),
  ]);
  const remainingSlots = mealSlots(opts.date).filter((g) => !filled.has(groupDef(g).mealType));
  if (!remainingSlots.length) return [];

  const committed = committedNutrition(opts.eaten, opts.planned);
  const kcalLeft = Math.max(200, calorieTarget - committed.calories);
  const proteinLeft = Math.max(0, proteinTarget - committed.proteinG);
  const weightSum = remainingSlots.reduce((s, g) => s + (SLOT_WEIGHT[g] ?? 0.2), 0);
  const home = isHomeCookDay(opts.date);

  return remainingSlots.map((group) => {
    const budget = (kcalLeft * (SLOT_WEIGHT[group] ?? 0.2)) / weightSum;
    const candidates = itemsInGroup(group);
    const scored = candidates.map((item) => {
      const over = Math.max(0, item.calories - budget * 1.15);
      const proteinScore = proteinLeft > 0 ? item.proteinG : 0;
      const sodiumBonus = item.lowSodium ? 8 : 0;
      const cookBonus = home && item.homeCook ? 6 : 0;
      const fit = item.calories <= budget * 1.2 ? 12 : 0;
      return { item, score: proteinScore + sodiumBonus + cookBonus + fit - over / 20 };
    });
    scored.sort((a, b) => b.score - a.score);
    const item = scored[0]?.item ?? candidates[0]!;
    const def = groupDef(group);
    return { group, mealType: def.mealType, label: def.label, item };
  });
}

export function alcoholNightAllowed(date: string): boolean {
  const d = weekdayMon0(date);
  return d !== 6 && d !== 1 && d !== 3;
}
