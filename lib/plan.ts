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
  calorieTarget: 2650,
  proteinTargetG: 190,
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

export const MEAL_TYPES = [
  { id: "desayuno", label: "Desayuno" },
  { id: "almuerzo", label: "Almuerzo" },
  { id: "merienda", label: "Merienda" },
  { id: "cena", label: "Cena" },
  { id: "otro", label: "Otro" },
] as const;

export type MealType = (typeof MEAL_TYPES)[number]["id"];
