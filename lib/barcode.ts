import type { FoodItem } from "./types";

/** Nutrition for one amount (a serving or 100 g). */
export type Nutrition = {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  sodiumMg: number;
  fiberG: number | null;
  sugarG: number | null;
};

export type ScannedFood = {
  barcode: string;
  name: string;
  brand: string;
  /** As printed: "1 taza (30 g)", "2 galletas". */
  servingLabel: string;
  servingG: number | null;
  perServing: Nutrition | null;
  per100g: Nutrition | null;
  /** off = Open Food Facts, etiqueta = AI read the label photo, manual = he typed or fixed it. */
  source: "off" | "etiqueta" | "manual";
  updatedAt: string | null;
};

/** Digits only; valid EAN-13, EAN-8, UPC-A (12) or UPC-E (8) by check digit. */
export function normalizeBarcode(raw: string): string | null {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (![8, 12, 13, 14].includes(digits.length)) return null;
  const body = digits.slice(0, -1);
  const check = Number(digits.at(-1));
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const d = Number(body[body.length - 1 - i]);
    sum += i % 2 === 0 ? d * 3 : d;
  }
  return (10 - (sum % 10)) % 10 === check ? digits : null;
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const r1 = (n: number) => Math.round(n * 10) / 10;

function nutritionFrom(nutr: Record<string, unknown>, suffix: "_100g" | "_serving"): Nutrition | null {
  let kcal = num(nutr[`energy-kcal${suffix}`]);
  if (kcal == null) {
    const kj = num(nutr[`energy-kj${suffix}`]) ?? num(nutr[`energy${suffix}`]);
    if (kj != null) kcal = kj / 4.184;
  }
  const protein = num(nutr[`proteins${suffix}`]);
  const carbs = num(nutr[`carbohydrates${suffix}`]);
  const fat = num(nutr[`fat${suffix}`]);
  if (kcal == null && protein == null && carbs == null && fat == null) return null;
  // OFF stores sodium and salt in grams.
  const sodiumG = num(nutr[`sodium${suffix}`]) ?? ((num(nutr[`salt${suffix}`]) ?? 0) / 2.5 || null);
  return {
    kcal: Math.round(kcal ?? (protein ?? 0) * 4 + (carbs ?? 0) * 4 + (fat ?? 0) * 9),
    proteinG: r1(protein ?? 0),
    carbsG: r1(carbs ?? 0),
    fatG: r1(fat ?? 0),
    sodiumMg: Math.round((sodiumG ?? 0) * 1000),
    fiberG: num(nutr[`fiber${suffix}`]) != null ? r1(num(nutr[`fiber${suffix}`])!) : null,
    sugarG: num(nutr[`sugars${suffix}`]) != null ? r1(num(nutr[`sugars${suffix}`])!) : null,
  };
}

/** Open Food Facts API v2 product response → our food, or null when it has no usable nutrition. */
export function fromOpenFoodFacts(barcode: string, body: unknown): ScannedFood | null {
  const b = (body && typeof body === "object" ? body : {}) as { status?: unknown; product?: Record<string, unknown> };
  const p = b.product;
  if (!p || b.status === 0) return null;
  const nutr = (p.nutriments && typeof p.nutriments === "object" ? p.nutriments : {}) as Record<string, unknown>;
  const per100g = nutritionFrom(nutr, "_100g");
  let perServing = nutritionFrom(nutr, "_serving");
  const servingG = num(p.serving_quantity);
  if (!perServing && per100g && servingG) perServing = scaleNutrition(per100g, servingG / 100);
  if (!perServing && !per100g) return null;
  const name =
    [p.product_name_es, p.product_name, p.generic_name].find((v) => typeof v === "string" && v.trim()) ?? "Producto";
  return {
    barcode,
    name: String(name).trim().slice(0, 120),
    brand: typeof p.brands === "string" ? p.brands.split(",")[0].trim().slice(0, 60) : "",
    servingLabel: typeof p.serving_size === "string" ? p.serving_size.trim().slice(0, 60) : servingG ? `${servingG} g` : "",
    servingG,
    perServing,
    per100g,
    source: "off",
    updatedAt: null,
  };
}

export function scaleNutrition(n: Nutrition, factor: number): Nutrition {
  return {
    kcal: Math.round(n.kcal * factor),
    proteinG: r1(n.proteinG * factor),
    carbsG: r1(n.carbsG * factor),
    fatG: r1(n.fatG * factor),
    sodiumMg: Math.round(n.sodiumMg * factor),
    fiberG: n.fiberG == null ? null : r1(n.fiberG * factor),
    sugarG: n.sugarG == null ? null : r1(n.sugarG * factor),
  };
}

export type Amount = { kind: "servings"; count: number } | { kind: "grams"; grams: number };

/** What he ate, as a meal item. Servings use the label's serving; grams use per-100 g (or the serving's weight). */
export function itemFromScan(food: ScannedFood, amount: Amount): FoodItem | null {
  let n: Nutrition | null = null;
  let portion = "";
  if (amount.kind === "servings") {
    const base = food.perServing ?? (food.per100g && food.servingG ? scaleNutrition(food.per100g, food.servingG / 100) : null);
    if (!base) return null;
    n = scaleNutrition(base, amount.count);
    portion = `${amount.count === 1 ? "1 porción" : `${amount.count} porciones`}${food.servingLabel ? ` de ${food.servingLabel}` : ""}`;
  } else {
    if (food.per100g) n = scaleNutrition(food.per100g, amount.grams / 100);
    else if (food.perServing && food.servingG) n = scaleNutrition(food.perServing, amount.grams / food.servingG);
    if (!n) return null;
    portion = `${Math.round(amount.grams)} g`;
  }
  return {
    name: food.brand ? `${food.name} (${food.brand})` : food.name,
    portion,
    calories: n.kcal,
    proteinG: n.proteinG,
    carbsG: n.carbsG,
    fatG: n.fatG,
    sodiumMg: n.sodiumMg,
    fiberG: n.fiberG ?? undefined,
    sugarG: n.sugarG ?? undefined,
  };
}

/** True when grams make sense for this food. */
export function gramsAvailable(food: ScannedFood) {
  return Boolean(food.per100g || (food.perServing && food.servingG));
}

const nutritionSchemaKeys = ["kcal", "proteinG", "carbsG", "fatG", "sodiumMg", "fiberG", "sugarG"] as const;

function cleanNutrition(raw: unknown): Nutrition | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const out: Record<string, number | null> = {};
  for (const k of nutritionSchemaKeys) {
    const v = num(r[k]);
    out[k] = k === "fiberG" || k === "sugarG" ? (v == null ? null : r1(v)) : v == null ? 0 : k === "kcal" || k === "sodiumMg" ? Math.round(v) : r1(v);
  }
  if (!out.kcal && !out.proteinG && !out.carbsG && !out.fatG) return null;
  return out as Nutrition;
}

/** Stored or edited food → clean food (or null). */
export function sanitizeScannedFood(raw: unknown): ScannedFood | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const barcode = normalizeBarcode(String(r.barcode ?? ""));
  if (!barcode) return null;
  const perServing = cleanNutrition(r.perServing);
  const per100g = cleanNutrition(r.per100g);
  if (!perServing && !per100g) return null;
  const servingG = num(r.servingG);
  return {
    barcode,
    name: typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 120) : "Producto",
    brand: typeof r.brand === "string" ? r.brand.trim().slice(0, 60) : "",
    servingLabel: typeof r.servingLabel === "string" ? r.servingLabel.trim().slice(0, 60) : "",
    servingG: servingG && servingG > 0 ? servingG : null,
    perServing,
    per100g,
    source: r.source === "off" || r.source === "etiqueta" ? r.source : "manual",
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : null,
  };
}
