import { addDays, eachDate, startOfWeekMonday } from "./dates";
import { generateWeekPlans, isDayPlanStyle, type DayPlanStyleId, type ScaledMeal } from "./day-plans";
import { menuItemById } from "./menu";
import {
  alcoholDefaultQty,
  alcoholProducts,
  productById,
  productsDisclaimer,
  SHOP_SECTIONS,
  type Product,
  type ShopSectionId,
} from "./products";
import type { MealSplitPct } from "./plan";
import { FOOD_DEFAULTS } from "./plan";
import type { MenuPref } from "./types";

export type ShoppingLine = {
  productId: string;
  name: string;
  section: ShopSectionId;
  qty: number;
  unit: string;
  priceRd: number;
  lineTotalRd: number;
  optionalAlcohol: boolean;
};

export type ShoppingSection = {
  id: ShopSectionId;
  label: string;
  items: ShoppingLine[];
  subtotalRd: number;
};

export type ShoppingList = {
  from: string;
  to: string;
  weeks: 1 | 2;
  days: number;
  disclaimer: string;
  sections: ShoppingSection[];
  items: ShoppingLine[];
  foodTotalRd: number;
  alcoholTotalRd: number;
  totalRd: number;
};

const COUNT_UNITS = new Set([
  "u.",
  "lata",
  "botella",
  "vaso",
  "rebanada",
  "scoop",
  "taza",
  "bolsita",
  "pieza",
  "cabeza",
  "rama",
  "uso",
  "cdta",
  "cda",
  "puñado",
]);

export function roundShopQty(qty: number, unit: string): number {
  if (qty <= 0) return 0;
  if (COUNT_UNITS.has(unit)) return Math.max(1, Math.round(qty));
  return Math.max(0.25, Math.round(qty * 4) / 4);
}

function addNeed(acc: Map<string, number>, productId: string, qty: number) {
  if (!productId || !(qty > 0)) return;
  acc.set(productId, (acc.get(productId) ?? 0) + qty);
}

function mealIngredients(meal: ScaledMeal, acc: Map<string, number>) {
  const item = menuItemById(meal.menuItemId);
  if (!item?.ingredients) return;
  const scale = meal.scale || 1;
  for (const ing of item.ingredients) {
    addNeed(acc, ing.productId, ing.qty * scale);
  }
}

function planForDay(
  plans: ReturnType<typeof generateWeekPlans>[string],
  chosen?: string | null,
): ReturnType<typeof generateWeekPlans>[string][number] | undefined {
  const style: DayPlanStyleId = isDayPlanStyle(chosen) ? chosen : "criollo";
  return plans.find((p) => p.id === style) ?? plans[0];
}

export function shoppingRange(from: string, weeks: 1 | 2) {
  const start = startOfWeekMonday(from);
  const days = weeks * 7;
  return { from: start, to: addDays(start, days - 1), days };
}

export function aggregateShopping(opts: {
  from: string;
  weeks: 1 | 2;
  calorieTarget?: number;
  proteinTarget?: number;
  split?: MealSplitPct;
  prefs?: Record<string, MenuPref>;
  chosenByDate?: Record<string, string | null | undefined>;
  includeAlcohol?: string[];
  avoid?: string[];
}): ShoppingList {
  const weeks = opts.weeks === 2 ? 2 : 1;
  const { from, to, days } = shoppingRange(opts.from, weeks);
  const calorieTarget = opts.calorieTarget ?? FOOD_DEFAULTS.calorieTarget;
  const needs = new Map<string, number>();
  const weekStarts = weeks === 2 ? [from, addDays(from, 7)] : [from];

  for (const weekStart of weekStarts) {
    const generated = generateWeekPlans({
      weekStart,
      calorieTarget,
      proteinTarget: opts.proteinTarget,
      split: opts.split,
      prefs: opts.prefs,
      avoid: opts.avoid,
    });
    for (const date of eachDate(weekStart, addDays(weekStart, 6))) {
      const plan = planForDay(generated[date] ?? [], opts.chosenByDate?.[date]);
      if (!plan) continue;
      for (const meal of plan.meals) mealIngredients(meal, needs);
    }
  }

  const include = new Set(opts.includeAlcohol ?? []);
  for (const product of alcoholProducts()) {
    if (!include.has(product.id)) continue;
    addNeed(needs, product.id, alcoholDefaultQty(product, weeks));
  }

  const items: ShoppingLine[] = [];
  for (const [productId, rawQty] of needs) {
    const product = productById(productId);
    if (!product) continue;
    const qty = roundShopQty(rawQty, product.unit);
    if (qty <= 0) continue;
    const lineTotalRd = Math.round(qty * product.priceRd);
    items.push(lineFromProduct(product, qty, lineTotalRd));
  }

  items.sort((a, b) => a.name.localeCompare(b.name, "es"));
  const sections: ShoppingSection[] = SHOP_SECTIONS.map((section) => {
    const sectionItems = items.filter((i) => i.section === section.id);
    return {
      id: section.id,
      label: section.label,
      items: sectionItems,
      subtotalRd: sectionItems.reduce((s, i) => s + i.lineTotalRd, 0),
    };
  }).filter((s) => s.items.length);

  const alcoholTotalRd = items.filter((i) => i.optionalAlcohol).reduce((s, i) => s + i.lineTotalRd, 0);
  const totalRd = items.reduce((s, i) => s + i.lineTotalRd, 0);

  return {
    from,
    to,
    weeks,
    days,
    disclaimer: productsDisclaimer(),
    sections,
    items,
    foodTotalRd: totalRd - alcoholTotalRd,
    alcoholTotalRd,
    totalRd,
  };
}

function lineFromProduct(product: Product, qty: number, lineTotalRd: number): ShoppingLine {
  return {
    productId: product.id,
    name: product.name,
    section: product.section,
    qty,
    unit: product.unit,
    priceRd: product.priceRd,
    lineTotalRd,
    optionalAlcohol: Boolean(product.optionalAlcohol),
  };
}

export function budgetForWeeks(weeklyBudgetRd: number | null | undefined, weeks: 1 | 2) {
  if (weeklyBudgetRd == null || !Number.isFinite(weeklyBudgetRd) || weeklyBudgetRd <= 0) {
    return { budgetRd: null as number | null, remainingRd: null as number | null, over: false };
  }
  return { budgetRd: Math.round(weeklyBudgetRd * weeks), remainingRd: 0, over: false };
}

export function budgetStatus(totalRd: number, weeklyBudgetRd: number | null | undefined, weeks: 1 | 2) {
  const base = budgetForWeeks(weeklyBudgetRd, weeks);
  if (base.budgetRd == null) return { ...base, remainingRd: null as number | null, over: false };
  const remainingRd = base.budgetRd - totalRd;
  return { budgetRd: base.budgetRd, remainingRd, over: remainingRd < 0 };
}
