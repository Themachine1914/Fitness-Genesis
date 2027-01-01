import { z } from "zod";
import { PLAN } from "./plan";

/** Where he trains. */
export const PLACES = [
  { id: "gym", label: "Gimnasio" },
  { id: "casa", label: "Casa" },
  { id: "afuera", label: "Afuera (parque, calle)" },
  { id: "mixto", label: "Un poco de todo" },
] as const;
export type PlaceId = (typeof PLACES)[number]["id"];

/** Things he may have at hand. Free text covers the rest. */
export const EQUIPMENT = [
  { id: "maquinas", label: "Máquinas de gym" },
  { id: "barra", label: "Barra y discos" },
  { id: "mancuernas", label: "Mancuernas" },
  { id: "banco", label: "Banco" },
  { id: "kettlebell", label: "Kettlebell" },
  { id: "bandas", label: "Bandas elásticas" },
  { id: "barra_fija", label: "Barra fija" },
  { id: "caminadora", label: "Caminadora" },
  { id: "bici", label: "Bicicleta o rodillo" },
  { id: "eliptica", label: "Elíptica" },
  { id: "piscina", label: "Piscina" },
  { id: "cuerda", label: "Cuerda de saltar" },
] as const;
export type EquipmentId = (typeof EQUIPMENT)[number]["id"];

/** Monday = 1 … Sunday = 7 (same as PLAN.gymDays). */
export const WEEKDAYS = [
  { id: 1, short: "Lun", label: "Lunes" },
  { id: 2, short: "Mar", label: "Martes" },
  { id: 3, short: "Mié", label: "Miércoles" },
  { id: 4, short: "Jue", label: "Jueves" },
  { id: 5, short: "Vie", label: "Viernes" },
  { id: 6, short: "Sáb", label: "Sábado" },
  { id: 7, short: "Dom", label: "Domingo" },
] as const;

export const ACTIVITIES = [
  { id: "pesas", label: "Pesas" },
  { id: "caminar", label: "Caminar" },
  { id: "correr", label: "Correr" },
  { id: "bici", label: "Bici" },
  { id: "nadar", label: "Nadar" },
  { id: "basket", label: "Baloncesto" },
  { id: "padel", label: "Pádel" },
  { id: "clases", label: "Clases en grupo" },
] as const;

export type Profile = {
  place: PlaceId;
  equipment: EquipmentId[];
  equipmentNotes: string;
  /** Days he can train, Monday = 1. */
  days: number[];
  minutesPerSession: number;
  timeOfDay: string;
  likes: string[];
  /** Injuries, pain or anything to take care of. */
  limits: string;
  heightCm: number | null;
  foodsYes: string;
  foodsNo: string;
  budgetNotes: string;
  /** Personal plan. Empty means "use what the app already had" (Genesis) or neutral defaults. */
  displayName: string;
  age: number | null;
  sex: "male" | "female" | null;
  startDate: string | null;
  startWeightLb: number | null;
  goalWeightLb: number | null;
  weeks: number | null;
  conditionsText: string;
  updatedAt: string | null;
};

const ALL_EQUIPMENT = EQUIPMENT.map((e) => e.id) as [EquipmentId, ...EquipmentId[]];
const ALL_PLACES = PLACES.map((p) => p.id) as [PlaceId, ...PlaceId[]];
const ALL_ACTIVITIES = new Set<string>(ACTIVITIES.map((a) => a.id));

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .catch("");

export const profileSchema = z.object({
  place: z.enum(ALL_PLACES).catch("gym"),
  equipment: z.array(z.enum(ALL_EQUIPMENT)).max(ALL_EQUIPMENT.length).catch([]),
  equipmentNotes: text(400),
  days: z.array(z.number().int().min(1).max(7)).max(7).catch([]),
  minutesPerSession: z.number().int().min(10).max(240).catch(60),
  timeOfDay: text(60),
  likes: z.array(z.string()).max(20).catch([]),
  limits: text(600),
  heightCm: z.number().min(120).max(230).nullable().catch(null),
  foodsYes: text(600),
  foodsNo: text(600),
  budgetNotes: text(300),
  displayName: text(60),
  age: z.number().int().min(14).max(100).nullable().catch(null),
  sex: z.enum(["male", "female"]).nullable().catch(null),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().catch(null),
  startWeightLb: z.number().min(60).max(700).nullable().catch(null),
  goalWeightLb: z.number().min(60).max(700).nullable().catch(null),
  weeks: z.number().int().min(2).max(104).nullable().catch(null),
  conditionsText: text(300),
});

export function defaultProfile(): Profile {
  return {
    place: "gym",
    equipment: [],
    equipmentNotes: "",
    days: [...PLAN.gymDays],
    minutesPerSession: 60,
    timeOfDay: PLAN.gymWindow,
    likes: [],
    limits: "",
    heightCm: null,
    foodsYes: "",
    foodsNo: "",
    budgetNotes: "",
    displayName: "",
    age: null,
    sex: null,
    startDate: null,
    startWeightLb: null,
    goalWeightLb: null,
    weeks: null,
    conditionsText: "",
    updatedAt: null,
  };
}

/** Accepts anything (stored JSON or a request body) and returns a clean profile. */
export function sanitizeProfile(raw: unknown): Profile {
  const base = defaultProfile();
  if (!raw || typeof raw !== "object") return base;
  const input = { ...base, ...(raw as Record<string, unknown>) };
  const parsed = profileSchema.parse(input);
  const updatedAt = (raw as { updatedAt?: unknown }).updatedAt;
  return {
    ...parsed,
    equipment: [...new Set(parsed.equipment)],
    days: [...new Set(parsed.days)].sort((a, b) => a - b),
    likes: [...new Set(parsed.likes.filter((l) => ALL_ACTIVITIES.has(l)))],
    updatedAt: typeof updatedAt === "string" ? updatedAt : null,
  };
}

/** A profile counts as filled once he saved it at least once. */
export function profileIsSet(profile: Profile) {
  return Boolean(profile.updatedAt);
}

export function labelsFor<T extends { id: string | number; label: string }>(
  list: readonly T[],
  ids: readonly (string | number)[],
) {
  return ids.map((id) => list.find((x) => x.id === id)?.label).filter(Boolean) as string[];
}

/**
 * Words from "foods he doesn't eat" used to skip menu dishes.
 * "cerdo, mariscos y leche" → ["cerdo", "mariscos", "leche"].
 */
export function avoidWords(foodsNo: string): string[] {
  return foodsNo
    .toLowerCase()
    .split(/[,;\n]|\s+y\s+|\s+ni\s+/)
    .map((w) => w.replace(/^(no\s+|nada de\s+)/, "").trim())
    .filter((w) => w.length >= 3)
    .slice(0, 30);
}

function fold(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** True when a dish name (or its ingredient names) mentions something he avoids. */
export function mentionsAvoided(haystack: string, words: string[]) {
  if (!words.length) return false;
  const h = fold(haystack);
  return words.some((w) => {
    const f = fold(w);
    // Match the word and simple plurals ("huevo" ↔ "huevos").
    const stem = f.replace(/e?s$/, "");
    return h.includes(f) || (stem.length >= 3 && h.includes(stem));
  });
}
