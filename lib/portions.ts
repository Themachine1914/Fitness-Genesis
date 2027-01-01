/**
 * Home measures for the food photo: the AI says what each item is measured in
 * (cucharón, pieza, taza…) and how many it sees; the user taps ½ · 1 · 1½ · 2 · 3
 * and the app recalculates locally, without calling the AI again.
 */
import type { FoodItem, MealEstimate } from "./types";
import { round0, round1 } from "./utils";

export const HOME_MEASURES = [
  "cucharón",
  "cuchara",
  "cucharadita",
  "taza",
  "vaso",
  "pieza",
  "unidad",
  "rebanada",
  "puñado",
] as const;

export type HomeMeasure = (typeof HOME_MEASURES)[number];

/** What the AI is told a "cucharón" is. "Mi cucharón" in settings corrects it. */
export const STANDARD_LADLE_CUPS = 0.75;

export const LADLE_CHOICES = [0.5, 0.75, 1, 1.25, 1.5] as const;

export const COUNT_CHOICES = [0.5, 1, 1.5, 2, 3] as const;

const PLURAL: Record<HomeMeasure, string> = {
  cucharón: "cucharones",
  cuchara: "cucharas",
  cucharadita: "cucharaditas",
  taza: "tazas",
  vaso: "vasos",
  pieza: "piezas",
  unidad: "unidades",
  rebanada: "rebanadas",
  puñado: "puñados",
};

/** "cucharones", "piezas", "unidades"… for the chip row title. */
export function measurePlural(measure: HomeMeasure): string {
  return PLURAL[measure];
}

export function isHomeMeasure(value: unknown): value is HomeMeasure {
  return typeof value === "string" && (HOME_MEASURES as readonly string[]).includes(value);
}

export function sanitizeLadleCups(value: unknown): number | undefined {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0.25 || n > 3) return undefined;
  return Math.round(n * 100) / 100;
}

/** "½", "1", "1½", "¾"… */
export function formatCount(n: number): string {
  const whole = Math.floor(n + 1e-9);
  const frac = Math.round((n - whole) * 100) / 100;
  const part = frac === 0.5 ? "½" : frac === 0.25 ? "¼" : frac === 0.75 ? "¾" : frac ? String(frac).slice(1) : "";
  if (!whole) return part || "0";
  return `${whole}${part}`;
}

export function formatMeasure(count: number, measure: HomeMeasure): string {
  return `${formatCount(count)} ${count > 1 ? PLURAL[measure] : measure}`;
}

/** The chips for one item: the standard ones plus whatever the AI saw, sorted. */
export function countChoices(seen?: number): number[] {
  const set = new Set<number>(COUNT_CHOICES);
  if (seen != null && seen > 0 && seen <= 12) set.add(Math.round(seen * 4) / 4);
  return [...set].sort((a, b) => a - b);
}

function seenCount(item: FoodItem): number {
  return item.measureCount != null && item.measureCount > 0 ? item.measureCount : 1;
}

/** How big one of the user's units is, in the AI's units (only the ladle changes). */
function unitSize(measure: HomeMeasure, ladleCups: number): number {
  return measure === "cucharón" ? ladleCups / STANDARD_LADLE_CUPS : 1;
}

const quarter = (n: number) => Math.max(0.25, Math.round(n * 4) / 4);

/** What the AI saw, expressed in the user's own measures (his ladle, not the standard one). */
export function seenInUserMeasure(item: FoodItem, ladleCups: number = STANDARD_LADLE_CUPS): number {
  if (!isHomeMeasure(item.measure)) return seenCount(item);
  return quarter(seenCount(item) / unitSize(item.measure, ladleCups));
}

/**
 * Applies the chosen counts (by item index, in the user's own measures) and his ladle size.
 * Untouched items keep the AI's estimate. Items without a home measure stay as they are.
 */
export function withPortions(
  estimate: MealEstimate,
  counts: Record<number, number>,
  ladleCups: number = STANDARD_LADLE_CUPS,
): MealEstimate {
  const items: FoodItem[] = estimate.items.map((item, i) => {
    if (!isHomeMeasure(item.measure)) return item;
    const seen = seenCount(item);
    const chosen = counts[i];
    const shownCount = chosen ?? seenInUserMeasure(item, ladleCups);
    const factor = chosen == null ? 1 : (chosen * unitSize(item.measure, ladleCups)) / seen;
    return {
      ...item,
      portion: formatMeasure(shownCount, item.measure),
      // Kept in the AI's units (standard ladle), so a later AI pass reads the same amount.
      measureCount: chosen == null ? seen : chosen * unitSize(item.measure, ladleCups),
      calories: round0(item.calories * factor),
      proteinG: round1(item.proteinG * factor),
      carbsG: round1(item.carbsG * factor),
      fatG: round1(item.fatG * factor),
      sodiumMg: round0(item.sodiumMg * factor),
      fiberG: item.fiberG == null ? undefined : round1(item.fiberG * factor),
      sugarG: item.sugarG == null ? undefined : round1(item.sugarG * factor),
    };
  });
  const sum = (k: "calories" | "proteinG" | "carbsG" | "fatG" | "sodiumMg") =>
    items.reduce((acc, it) => acc + (it[k] ?? 0), 0);
  return {
    ...estimate,
    items,
    calories: round0(sum("calories")),
    proteinG: round1(sum("proteinG")),
    carbsG: round1(sum("carbsG")),
    fatG: round1(sum("fatG")),
    sodiumMg: round0(sum("sodiumMg")),
  };
}
