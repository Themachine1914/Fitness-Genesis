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

export const MEAL_TYPES = [
  { id: "desayuno", label: "Desayuno" },
  { id: "almuerzo", label: "Almuerzo" },
  { id: "merienda", label: "Merienda" },
  { id: "cena", label: "Cena" },
  { id: "otro", label: "Otro" },
] as const;

export type MealType = (typeof MEAL_TYPES)[number]["id"];
