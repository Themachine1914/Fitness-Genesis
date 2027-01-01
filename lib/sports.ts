import { FOOD_DEFAULTS, MEAL_SPLIT_PCT } from "./plan";

export const SPORT_IDS = [
  "gym",
  "walking",
  "running",
  "cycling",
  "swimming",
  "triathlon",
  "basketball",
  "padel",
  "other",
] as const;

export type SportId = (typeof SPORT_IDS)[number];

export type SportField = "duration" | "avgHr" | "rpe" | "distance" | "pace" | "speed" | "laps" | "indoor";

export type SportDef = {
  id: SportId;
  label: string;
  short: string;
  fields: SportField[];
};

export const SPORTS: SportDef[] = [
  { id: "gym", label: "Gimnasio / fuerza", short: "Gym", fields: ["duration", "avgHr", "rpe"] },
  { id: "walking", label: "Caminata", short: "Caminata", fields: ["duration", "distance", "pace", "avgHr", "rpe"] },
  { id: "running", label: "Carrera", short: "Correr", fields: ["duration", "distance", "pace", "avgHr", "rpe"] },
  {
    id: "cycling",
    label: "Ciclismo / rodillo",
    short: "Bici",
    fields: ["duration", "distance", "speed", "avgHr", "rpe", "indoor"],
  },
  { id: "swimming", label: "Natación", short: "Nadar", fields: ["duration", "distance", "laps", "avgHr", "rpe"] },
  { id: "triathlon", label: "Triatlón / brick", short: "Tri", fields: ["duration", "distance", "avgHr", "rpe"] },
  { id: "basketball", label: "Baloncesto", short: "Basket", fields: ["duration", "avgHr", "rpe"] },
  { id: "padel", label: "Pádel", short: "Pádel", fields: ["duration", "avgHr", "rpe"] },
  {
    id: "other",
    label: "Otro",
    short: "Otro",
    fields: ["duration", "distance", "pace", "speed", "laps", "avgHr", "rpe", "indoor"],
  },
];

export const DEFAULT_SETTINGS = {
  sportFocus: "gym" as SportId,
  weeklySessionTarget: 3,
  calorieTarget: FOOD_DEFAULTS.calorieTarget,
  proteinTargetG: FOOD_DEFAULTS.proteinTargetG,
  mealSplit: { ...MEAL_SPLIT_PCT },
  splitScenario: "balanceado" as const,
  weeklyBudgetRd: null as number | null,
  alcoholShopping: [] as string[],
  ladleCups: 0.75,
};

export function defaultSettings() {
  return {
    sportFocus: DEFAULT_SETTINGS.sportFocus,
    weeklySessionTarget: DEFAULT_SETTINGS.weeklySessionTarget,
    calorieTarget: DEFAULT_SETTINGS.calorieTarget,
    proteinTargetG: DEFAULT_SETTINGS.proteinTargetG,
    mealSplit: { ...DEFAULT_SETTINGS.mealSplit },
    splitScenario: DEFAULT_SETTINGS.splitScenario,
    weeklyBudgetRd: DEFAULT_SETTINGS.weeklyBudgetRd,
    alcoholShopping: [...DEFAULT_SETTINGS.alcoholShopping],
    ladleCups: DEFAULT_SETTINGS.ladleCups,
    updatedAt: new Date().toISOString(),
  };
}

const HEALTHKIT_MAP: [RegExp, SportId][] = [
  [/p[aá]del/i, "padel"],
  [/baloncesto|b[aá]squet|basket/i, "basketball"],
  [/nataci[oó]n|nadar|swim|pool|open.?water/i, "swimming"],
  [/correr|carrera|run|jog|trail/i, "running"],
  [/caminar|caminata|paseo|walk|outdoor.?walk|hiking|senderismo/i, "walking"],
  [
    /ciclismo|bicicleta|\bbici\b|cycle|cycling|bike|biking|spin|trainer|wattbike|kickr|indoor.?cycle|en interiores/i,
    "cycling",
  ],
  [/triatl[oó]n|triathlon|brick|duathlon|transition/i, "triathlon"],
  [
    /fuerza|pesas|gimnasio|gym|hiit|funcional|core|strength|weight|cross.?fit|traditional strength|entrenamiento de fuerza/i,
    "gym",
  ],
];

export function isSportId(value: string | undefined | null): value is SportId {
  return Boolean(value && (SPORT_IDS as readonly string[]).includes(value));
}

export function sportDef(id: SportId): SportDef {
  return SPORTS.find((s) => s.id === id) ?? SPORTS[SPORTS.length - 1]!;
}

export function inferSport(raw: string | undefined): SportId {
  const text = (raw ?? "").trim();
  if (isSportId(text)) return text;
  for (const [re, id] of HEALTHKIT_MAP) {
    if (re.test(text)) return id;
  }
  return "other";
}

export function inferIndoor(raw: string | undefined, sport?: SportId): boolean | undefined {
  const text = (raw ?? "").toLowerCase();
  if (/indoor|interior(?:es)?|trainer|rodillo|spin|wattbike|kickr|smart.?trainer/.test(text)) return true;
  if (sport === "cycling" && /indoor.?cycle|en interiores/.test(text)) return true;
  return undefined;
}

export function sportHas(id: SportId, field: SportField): boolean {
  return sportDef(id).fields.includes(field);
}

export function formatPace(minPerKm?: number): string | undefined {
  if (minPerKm == null || !Number.isFinite(minPerKm) || minPerKm <= 0) return undefined;
  const min = Math.floor(minPerKm);
  const sec = Math.round((minPerKm - min) * 60);
  if (sec === 60) return `${min + 1}:00 /km`;
  return `${min}:${String(sec).padStart(2, "0")} /km`;
}

/** 26.17 min → 26:10 */
export function formatDurationMin(min?: number): string | undefined {
  if (min == null || !Number.isFinite(min) || min <= 0) return undefined;
  const totalSec = Math.round(min * 60);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  if (s === 0) return `${m} min`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function derivedPace(distanceKm?: number, durationMin?: number): number | undefined {
  if (!distanceKm || !durationMin || distanceKm <= 0) return undefined;
  return durationMin / distanceKm;
}

export function derivedSpeed(distanceKm?: number, durationMin?: number): number | undefined {
  if (!distanceKm || !durationMin || durationMin <= 0) return undefined;
  return distanceKm / (durationMin / 60);
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatWorkoutLine(w: {
  sport: SportId;
  type?: string;
  title?: string;
  durationMin?: number;
  avgHr?: number;
  maxHr?: number;
  rpe?: number;
  distanceKm?: number;
  paceMinPerKm?: number;
  speedKmh?: number;
  laps?: number;
  indoor?: boolean;
  activeKcal?: number;
}): string {
  const bits = [w.title || w.type || sportDef(w.sport).short];
  if (w.indoor && w.sport === "cycling") bits.push("rodillo");
  const dur = formatDurationMin(w.durationMin);
  if (dur) bits.push(dur);
  if (w.distanceKm != null) bits.push(`${w.distanceKm} km`);
  if (w.paceMinPerKm != null && sportHas(w.sport, "pace")) bits.push(formatPace(w.paceMinPerKm) ?? "");
  if (w.speedKmh != null && sportHas(w.sport, "speed")) bits.push(`${w.speedKmh} km/h`);
  if (w.laps != null) bits.push(`${w.laps} vueltas`);
  if (w.activeKcal != null) bits.push(`${w.activeKcal} kcal`);
  if (w.avgHr != null) bits.push(`${w.avgHr} lpm`);
  if (w.maxHr != null) bits.push(`máx ${w.maxHr}`);
  if (w.rpe != null) bits.push(`RPE ${w.rpe}`);
  return bits.filter(Boolean).join(" · ");
}
