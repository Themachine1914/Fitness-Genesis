import type { ClarifyQuestion, FoodItem, MealEstimate } from "./types";
import type { MealType } from "./plan";
import { round0, round1 } from "./utils";

export const DEFAULT_QUESTIONS: ClarifyQuestion[] = [
  {
    id: "portion",
    prompt: "¿Qué tan grande fue la porción?",
    options: [
      { id: "small", label: "Pequeña" },
      { id: "normal", label: "Normal (un plato)" },
      { id: "large", label: "Grande" },
      { id: "share", label: "Para compartir / sobró" },
    ],
  },
  {
    id: "oil",
    prompt: "¿Llevaba aceite extra o estaba frito?",
    options: [
      { id: "none", label: "Casi sin aceite" },
      { id: "some", label: "Un chorrito / guisado" },
      { id: "fried", label: "Frito" },
      { id: "heavy", label: "Muy aceitoso o empanado" },
    ],
  },
  {
    id: "drink",
    prompt: "¿Qué bebiste con esto?",
    options: [
      { id: "water", label: "Agua / nada" },
      { id: "coffee", label: "Café o té" },
      { id: "juice", label: "Jugo" },
      { id: "soda", label: "Refresco" },
      { id: "beer", label: "Cerveza" },
    ],
  },
];

const PORTION_SCALE: Record<string, number> = {
  small: 0.7,
  normal: 1,
  large: 1.35,
  share: 0.55,
};

const OIL_ADD: Record<string, { calories: number; fatG: number; sodiumMg: number }> = {
  none: { calories: 0, fatG: 0, sodiumMg: 0 },
  some: { calories: 80, fatG: 9, sodiumMg: 40 },
  fried: { calories: 180, fatG: 14, sodiumMg: 120 },
  heavy: { calories: 280, fatG: 22, sodiumMg: 220 },
};

const DRINK_ADD: Record<string, { calories: number; proteinG: number; carbsG: number; sodiumMg: number; name: string }> =
  {
    water: { calories: 0, proteinG: 0, carbsG: 0, sodiumMg: 0, name: "" },
    coffee: { calories: 20, proteinG: 0, carbsG: 3, sodiumMg: 5, name: "Café con un poco de azúcar" },
    juice: { calories: 120, proteinG: 1, carbsG: 28, sodiumMg: 10, name: "Jugo (vaso)" },
    soda: { calories: 140, proteinG: 0, carbsG: 39, sodiumMg: 45, name: "Refresco (lata)" },
    beer: { calories: 150, proteinG: 1, carbsG: 13, sodiumMg: 14, name: "Cerveza (botella)" },
  };

function scaleItems(items: FoodItem[], factor: number): FoodItem[] {
  return items.map((item) => ({
    ...item,
    calories: round0(item.calories * factor),
    proteinG: round1(item.proteinG * factor),
    carbsG: round1(item.carbsG * factor),
    fatG: round1(item.fatG * factor),
    sodiumMg: round0(item.sodiumMg * factor),
  }));
}

function sumItems(items: FoodItem[]) {
  return items.reduce(
    (acc, item) => {
      acc.calories += item.calories;
      acc.proteinG += item.proteinG;
      acc.carbsG += item.carbsG;
      acc.fatG += item.fatG;
      acc.sodiumMg += item.sodiumMg;
      return acc;
    },
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, sodiumMg: 0 },
  );
}

export function applyClarifications(
  estimate: MealEstimate,
  answers: Record<string, string>,
): MealEstimate {
  const factor = PORTION_SCALE[answers.portion ?? "normal"] ?? 1;
  const items = scaleItems(estimate.items, factor);
  const oil = OIL_ADD[answers.oil ?? "some"] ?? OIL_ADD.some;
  const drink = DRINK_ADD[answers.drink ?? "water"] ?? DRINK_ADD.water;

  if (oil.calories) {
    items.push({
      name: answers.oil === "fried" || answers.oil === "heavy" ? "Aceite de fritura" : "Aceite de cocina",
      portion: answers.oil === "heavy" ? "2–3 cdas" : answers.oil === "fried" ? "1–2 cdas" : "1 cda",
      calories: oil.calories,
      proteinG: 0,
      carbsG: 0,
      fatG: oil.fatG,
      sodiumMg: oil.sodiumMg,
    });
  }
  if (drink.name) {
    items.push({
      name: drink.name,
      portion: "1 porción",
      calories: drink.calories,
      proteinG: drink.proteinG,
      carbsG: drink.carbsG,
      fatG: 0,
      sodiumMg: drink.sodiumMg,
    });
  }

  const totals = sumItems(items);
  return {
    ...estimate,
    items,
    calories: round0(totals.calories),
    proteinG: round1(totals.proteinG),
    carbsG: round1(totals.carbsG),
    fatG: round1(totals.fatG),
    sodiumMg: round0(totals.sodiumMg),
  };
}

export function mockDominicanEstimate(mealType: MealType): MealEstimate {
  const templates: Record<MealType, { description: string; items: FoodItem[] }> = {
    desayuno: {
      description: "Desayuno criollo (estimado de demostración)",
      items: [
        { name: "Mangú de plátano", portion: "1 taza", calories: 240, proteinG: 3, carbsG: 58, fatG: 1, sodiumMg: 220 },
        { name: "Huevos revueltos", portion: "2 unidades", calories: 180, proteinG: 12, carbsG: 1, fatG: 14, sodiumMg: 170 },
        { name: "Salami frito", portion: "2 rebanadas", calories: 160, proteinG: 8, carbsG: 1, fatG: 14, sodiumMg: 620 },
      ],
    },
    almuerzo: {
      description: "Bandera dominicana (estimado de demostración)",
      items: [
        { name: "Arroz blanco", portion: "1.5 tazas", calories: 310, proteinG: 6, carbsG: 68, fatG: 0.5, sodiumMg: 8 },
        { name: "Habichuelas guisadas", portion: "3/4 taza", calories: 160, proteinG: 9, carbsG: 28, fatG: 2, sodiumMg: 480 },
        { name: "Pollo guisado", portion: "muslo con piel", calories: 280, proteinG: 28, carbsG: 4, fatG: 16, sodiumMg: 540 },
        { name: "Plátano maduro frito", portion: "3 rodajas", calories: 180, proteinG: 1, carbsG: 28, fatG: 8, sodiumMg: 6 },
        { name: "Ensalada (tomate/repollo)", portion: "1 taza", calories: 35, proteinG: 1, carbsG: 7, fatG: 0, sodiumMg: 40 },
      ],
    },
    merienda: {
      description: "Merienda (estimado de demostración)",
      items: [
        { name: "Yogur natural", portion: "1 vaso", calories: 140, proteinG: 12, carbsG: 16, fatG: 4, sodiumMg: 90 },
        { name: "Plátano maduro", portion: "1 mediano", calories: 180, proteinG: 2, carbsG: 47, fatG: 0.5, sodiumMg: 2 },
      ],
    },
    cena: {
      description: "Cena liviana criolla (estimado de demostración)",
      items: [
        { name: "Pechuga a la plancha", portion: "150 g", calories: 220, proteinG: 40, carbsG: 0, fatG: 5, sodiumMg: 180 },
        { name: "Ensalada verde", portion: "plato", calories: 90, proteinG: 3, carbsG: 8, fatG: 5, sodiumMg: 120 },
        { name: "Arroz blanco", portion: "1 taza", calories: 205, proteinG: 4, carbsG: 45, fatG: 0.4, sodiumMg: 5 },
      ],
    },
    otro: {
      description: "Comida criolla (estimado de demostración)",
      items: [
        { name: "Arroz con pollo", portion: "plato", calories: 520, proteinG: 32, carbsG: 58, fatG: 16, sodiumMg: 780 },
      ],
    },
  };

  const t = templates[mealType];
  const totals = sumItems(t.items);
  return {
    mealType,
    description: t.description,
    items: t.items,
    calories: round0(totals.calories),
    proteinG: round1(totals.proteinG),
    carbsG: round1(totals.carbsG),
    fatG: round1(totals.fatG),
    sodiumMg: round0(totals.sodiumMg),
    questions: DEFAULT_QUESTIONS,
    assumptions: [
      "Sin clave de IA: esto es un plato típico de demostración, no una lectura de tu foto.",
      "Las porciones son de restaurante / casa criolla, no de dieta hospitalaria.",
    ],
    usedAi: false,
  };
}

export function totalsFromItems(items: FoodItem[]) {
  const t = sumItems(items);
  return {
    calories: round0(t.calories),
    proteinG: round1(t.proteinG),
    carbsG: round1(t.carbsG),
    fatG: round1(t.fatG),
    sodiumMg: round0(t.sodiumMg),
  };
}

/** Fiber and sugar of a set of items; null when no item has the number. */
export function fiberSugar(items: FoodItem[]) {
  const withFiber = items.filter((i) => i.fiberG != null);
  const withSugar = items.filter((i) => i.sugarG != null);
  return {
    fiberG: withFiber.length ? round1(withFiber.reduce((s, i) => s + (i.fiberG ?? 0), 0)) : null,
    sugarG: withSugar.length ? round1(withSugar.reduce((s, i) => s + (i.sugarG ?? 0), 0)) : null,
  };
}

/** Readable amount: 0.5 → "½", 1.5 → "1½", 3 → "3". */
export function formatScale(n: number) {
  const whole = Math.floor(n);
  const frac = Math.round((n - whole) * 4) / 4;
  const f = frac === 0.5 ? "½" : frac === 0.25 ? "¼" : frac === 0.75 ? "¾" : "";
  if (!f) return String(Math.round(n * 100) / 100);
  return whole ? `${whole}${f}` : f;
}

/**
 * Sets each item's amount to `scales[i]` times what was first logged
 * (3 beers instead of 1, half the plate), and recomputes the meal totals.
 * Works from the item's own saved scale, so editing twice doesn't compound.
 */
export function rescaleMeal<T extends { items: FoodItem[] }>(meal: T, scales: number[]) {
  const items = meal.items.map((item, i) => {
    const target = scales[i];
    if (target == null || !Number.isFinite(target) || target <= 0) return item;
    const current = item.scale ?? 1;
    const f = target / current;
    const basePortion = item.basePortion ?? item.portion;
    return {
      ...item,
      scale: target,
      basePortion,
      portion: target === 1 ? basePortion : `${formatScale(target)} × ${basePortion}`,
      calories: round0(item.calories * f),
      proteinG: round1(item.proteinG * f),
      carbsG: round1(item.carbsG * f),
      fatG: round1(item.fatG * f),
      sodiumMg: round0(item.sodiumMg * f),
      fiberG: item.fiberG == null ? undefined : round1(item.fiberG * f),
      sugarG: item.sugarG == null ? undefined : round1(item.sugarG * f),
    };
  });
  return { ...meal, items, ...totalsFromItems(items) };
}
