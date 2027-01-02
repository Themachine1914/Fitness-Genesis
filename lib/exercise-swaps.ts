import type { HoyToca } from "./gamification";
import type { EquipmentId, Profile } from "./profile";
import type { Exercise } from "./routine";

/** Exercises changed for one day only. Kept in plan_docs under "swaps"; the weekly routine is never touched. */
export type DaySwaps = { date: string; to: Record<string, string> };

type Group = "pierna" | "cadera" | "pecho" | "hombro" | "espalda" | "abdomen" | "biceps" | "triceps" | "cardio";
type Option = {
  name: string;
  groups: Group[];
  /** Needs any one of these; nothing listed = no equipment. */
  needs?: EquipmentId[];
  /** Left out when his "qué cuidar" mentions this. */
  avoid?: RegExp;
  /** Only when sets × reps of the original would make no sense (holds against reps). */
  dose?: string;
};

const KNEE = /rodilla|menisco/;
const BACK = /espalda|lumbar|hernia|ciatica/;
const SHOULDER = /hombro|manguito/;
const WRIST = /muneca/;

// In order of preference inside each group.
const OPTIONS: Option[] = [
  { name: "Sentadilla goblet", groups: ["pierna"], needs: ["mancuernas", "kettlebell"], avoid: KNEE },
  { name: "Prensa de pierna", groups: ["pierna"], needs: ["maquinas"], avoid: KNEE },
  { name: "Sentadilla a silla", groups: ["pierna"] },
  { name: "Subidas al cajón", groups: ["pierna"], avoid: KNEE },
  { name: "Zancadas cortas", groups: ["pierna"], avoid: KNEE },
  { name: "Puente de glúteo", groups: ["cadera", "pierna"] },
  { name: "Peso muerto rumano", groups: ["cadera"], needs: ["mancuernas", "barra", "kettlebell"], avoid: BACK },
  { name: "Curl femoral en máquina", groups: ["cadera"], needs: ["maquinas"] },
  { name: "Hip thrust", groups: ["cadera"], needs: ["banco"], avoid: BACK },
  { name: "Press de pecho en máquina", groups: ["pecho"], needs: ["maquinas"], avoid: SHOULDER },
  { name: "Flexiones inclinadas", groups: ["pecho"], avoid: new RegExp(`${SHOULDER.source}|${WRIST.source}`) },
  { name: "Flexiones en pared", groups: ["pecho", "hombro"] },
  { name: "Press de hombro sentado", groups: ["hombro"], needs: ["mancuernas"], avoid: SHOULDER },
  { name: "Elevaciones laterales", groups: ["hombro"], needs: ["mancuernas"], avoid: SHOULDER },
  { name: "Face pull", groups: ["hombro", "espalda"], needs: ["maquinas"] },
  { name: "Jalón al pecho", groups: ["espalda"], needs: ["maquinas"] },
  { name: "Remo sentado en polea", groups: ["espalda"], needs: ["maquinas"] },
  { name: "Remo con mancuerna", groups: ["espalda"], needs: ["mancuernas"], avoid: BACK },
  { name: "Remo con banda", groups: ["espalda"], needs: ["bandas"] },
  { name: "Remo con mochila", groups: ["espalda"], avoid: BACK },
  { name: "Bird dog", groups: ["abdomen", "cadera"], avoid: WRIST, dose: "3 × 8 por lado" },
  { name: "Dead bug", groups: ["abdomen"], dose: "3 × 8 por lado" },
  { name: "Plancha", groups: ["abdomen"], avoid: SHOULDER, dose: "3 × 30 s" },
  { name: "Plancha lateral", groups: ["abdomen"], avoid: SHOULDER, dose: "3 × 20 s por lado" },
  { name: "Curl de bíceps", groups: ["biceps"], needs: ["mancuernas"] },
  { name: "Remo con banda", groups: ["biceps"], needs: ["bandas"] },
  { name: "Extensión de tríceps en polea", groups: ["triceps"], needs: ["maquinas"] },
  { name: "Flexiones en pared", groups: ["triceps"] },
  { name: "Caminata a paso rápido", groups: ["cardio"] },
  { name: "Bici suave", groups: ["cardio"], needs: ["bici"] },
  { name: "Elíptica suave", groups: ["cardio"], needs: ["eliptica"] },
  { name: "Caminadora en subida", groups: ["cardio"], needs: ["caminadora"] },
  { name: "Nadar suave", groups: ["cardio"], needs: ["piscina"] },
];

// What an exercise works, from its name. First match wins.
const GROUP_OF: [RegExp, Group][] = [
  [/^(caminar|caminata|caminadora|cinta|trot|correr|carrera|bici|rodillo|eliptica|nadar|natacion|cardio|cuerda)/, "cardio"],
  [/triceps|fondos/, "triceps"],
  [/curl femoral|peso muerto|hip thrust|puente|gluteo|cadera|femoral|isquio/, "cadera"],
  [/curl|biceps/, "biceps"],
  [/sentadilla|prensa|zancada|desplante|estocada|cuadriceps|extension de pierna|step ?up|cajon|pierna/, "pierna"],
  [/face ?pull|remo|jalon|dominada|dorsal/, "espalda"],
  [/hombro|militar|laterales/, "hombro"],
  [/press|flexion|lagartija|push ?up|pecho|apertura/, "pecho"],
  [/plancha|abdom|crunch|bird ?dog|dead ?bug|core|pallof/, "abdomen"],
];

const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function groupOf(name: string): Group | null {
  const n = plain(name);
  if (/^(calentamiento|estiramiento|movilidad)/.test(n)) return null;
  return GROUP_OF.find(([re]) => re.test(n))?.[1] ?? null;
}

/** "Press de pecho" and "Press de pecho en máquina" are the same thing to him. */
function same(a: string, b: string) {
  const [x, y] = [plain(a), plain(b)];
  return x === y || x.startsWith(`${y} `) || y.startsWith(`${x} `);
}

/** Up to three exercises for the same part of the body, with what he has and minding what he must take care of. */
export function suggestSwaps(name: string, today: string[], profile: Pick<Profile, "place" | "equipment" | "limits">): string[] {
  const group = groupOf(name);
  if (!group) return [];
  const limits = plain(profile.limits);
  const has = (ids: EquipmentId[]) =>
    // A gym with nothing ticked is a normal gym.
    (profile.place === "gym" && !profile.equipment.length && !ids.includes("piscina")) || ids.some((id) => profile.equipment.includes(id));
  return OPTIONS.filter((o) => o.groups.includes(group))
    .filter((o) => !o.needs || has(o.needs))
    .filter((o) => !(limits && o.avoid?.test(limits)))
    .filter((o) => ![name, ...today].some((t) => same(t, o.name)))
    .map((o) => o.name)
    .slice(0, 3);
}

export function sanitizeSwaps(raw: unknown, date: string): DaySwaps {
  const r = (raw && typeof raw === "object" ? raw : {}) as { date?: unknown; to?: unknown };
  const to: Record<string, string> = {};
  if (r.date === date && r.to && typeof r.to === "object") {
    for (const [from, name] of Object.entries(r.to)) if (typeof name === "string" && name.trim()) to[from] = name.trim().slice(0, 80);
  }
  return { date, to };
}

export type TodayExercise = Exercise & {
  /** The routine's own exercise, when he changed it for today. */
  insteadOf?: string;
  options?: string[];
};

function swapOne(ex: Exercise, name: string): TodayExercise {
  const option = OPTIONS.find((o) => plain(o.name) === plain(name));
  return { name, dose: option?.dose ?? ex.dose, note: "", insteadOf: ex.name };
}

/** Today's training with his changes for the day, and with suggestions when a profile is given. */
export function withSwaps(plan: HoyToca, swaps: DaySwaps, profile?: Profile): HoyToca {
  if (!plan.exercises?.length) return plan;
  const list: TodayExercise[] = plan.exercises.map((ex) => (Object.hasOwn(swaps.to, ex.name) ? swapOne(ex, swaps.to[ex.name]) : ex));
  if (!profile) return { ...plan, exercises: list };
  const names = list.map((e) => e.name);
  return { ...plan, exercises: list.map((e) => ({ ...e, options: suggestSwaps(e.insteadOf ?? e.name, names, profile) })) };
}
