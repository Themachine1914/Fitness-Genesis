export const PLAN = {
  name: "Genesis",
  age: 40,
  sex: "male" as const,
  timezone: "America/Santo_Domingo",
  startDate: "2026-11-30",
  endDate: "2027-02-21",
  weeks: 12,
  startWeightLb: 290,
  goalWeightLb: 250,
  gymDays: [1, 3, 5] as const, // Mon / Wed / Fri
  gymWindow: "05:30–07:30",
  // kcal / protein targets live in settings (FOOD_DEFAULTS as default) so the app and the coach use one number.
  sodiumTargetMg: 1500,
  sodiumUpperMg: 2300,
  sleepTargetHours: 7,
  lossBandLbPerWeek: [1, 1.5] as const,
  conditions: ["Hipertensión arterial", "Medicación diaria"],
} as const;

/** Daily food targets (editable in settings). The 12-week PLAN kcal above is the original band. */
export const FOOD_DEFAULTS = {
  calorieTarget: 2200,
  proteinTargetG: 180,
} as const;

/** Percent of the day's kcal. Almuerzo is the big meal. */
export const MEAL_SPLIT_PCT = {
  desayuno: 25,
  almuerzo: 40,
  cena: 25,
  merienda: 10,
} as const;

export type MealSplitPct = {
  desayuno: number;
  almuerzo: number;
  cena: number;
  merienda: number;
};

/** Daily calorie distribution. `balanceado` is the original 25/40/25/10 split. */
export const SPLIT_SCENARIOS = {
  balanceado: {
    id: "balanceado",
    label: "Balanceado",
    hint: "Almuerzo más grande (el de siempre).",
    split: { desayuno: 25, almuerzo: 40, cena: 25, merienda: 10 } satisfies MealSplitPct,
  },
  manana: {
    id: "manana",
    label: "Más en la mañana",
    hint: "Desayuno y almuerzo fuertes, cena ligera.",
    split: { desayuno: 35, almuerzo: 35, cena: 18, merienda: 12 } satisfies MealSplitPct,
  },
  noche: {
    id: "noche",
    label: "Más en la noche",
    hint: "Cena más grande, desayuno más corto.",
    split: { desayuno: 18, almuerzo: 32, cena: 40, merienda: 10 } satisfies MealSplitPct,
  },
} as const;

export type SplitScenarioId = keyof typeof SPLIT_SCENARIOS;

export function isSplitScenario(value: string | null | undefined): value is SplitScenarioId {
  return Boolean(value && value in SPLIT_SCENARIOS);
}

export const MEAL_TYPES = [
  { id: "desayuno", label: "Desayuno" },
  { id: "almuerzo", label: "Almuerzo" },
  { id: "merienda", label: "Merienda" },
  { id: "cena", label: "Cena" },
  { id: "otro", label: "Otro" },
] as const;

export type MealType = (typeof MEAL_TYPES)[number]["id"];
