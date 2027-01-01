import { z } from "zod";
import { weekdayMon0 } from "./dates";
import { PLAN } from "./plan";
import { OWNER_GOALS, personLine, type Goals } from "./goals";
import { EQUIPMENT, labelsFor, ACTIVITIES, PLACES, WEEKDAYS, type Profile } from "./profile";

export const DAY_KINDS = [
  { id: "fuerza", label: "Fuerza" },
  { id: "cardio", label: "Cardio" },
  { id: "deporte", label: "Deporte" },
  { id: "movilidad", label: "Movilidad" },
  { id: "descanso", label: "Descanso" },
] as const;
export type DayKind = (typeof DAY_KINDS)[number]["id"];
const KIND_IDS = DAY_KINDS.map((k) => k.id) as [DayKind, ...DayKind[]];

export type Exercise = {
  name: string;
  /** "3 × 10", "20 min", "8 por lado"… free text so coach plans fit as written. */
  dose: string;
  note: string;
};

export type RoutineDay = {
  /** Monday = 1 … Sunday = 7. */
  weekday: number;
  kind: DayKind;
  title: string;
  minutes: number;
  exercises: Exercise[];
};

export type Routine = {
  source: "ia" | "coach" | "base" | "manual";
  notes: string;
  days: RoutineDay[];
  updatedAt: string | null;
};

const exerciseSchema = z.object({
  name: z.string().trim().min(1).max(80),
  dose: z.string().trim().max(40).catch(""),
  note: z.string().trim().max(160).catch(""),
});

const daySchema = z.object({
  weekday: z.number().int().min(1).max(7),
  kind: z.enum(KIND_IDS).catch("descanso"),
  title: z.string().trim().max(60).catch(""),
  minutes: z.number().int().min(0).max(240).catch(0),
  exercises: z.array(exerciseSchema).max(14).catch([]),
});

/** What the model must return. */
export const routineModelSchema = z.object({
  days: z
    .array(
      z.object({
        weekday: z.number().int().min(1).max(7).describe("1 = lunes … 7 = domingo"),
        kind: z.enum(KIND_IDS),
        title: z.string().describe("Nombre corto del día, p. ej. 'Pierna y glúteo'"),
        minutes: z.number().int().describe("Minutos totales de la sesión; 0 si es descanso"),
        exercises: z
          .array(
            z.object({
              name: z.string(),
              dose: z.string().describe("Series × repeticiones, o minutos: '3 × 10', '25 min'"),
              note: z.string().describe("Pista corta de técnica o intensidad; vacío si no hace falta"),
            }),
          )
          .describe("Vacío en días de descanso"),
      }),
    )
    .describe("Exactamente 7 días, del 1 al 7"),
  notes: z.string().describe("2 o 3 frases: cómo progresar y qué cuidar. Sin consejo médico."),
});

const KIND_TITLE: Record<DayKind, string> = {
  fuerza: "Fuerza",
  cardio: "Cardio",
  deporte: "Deporte",
  movilidad: "Movilidad",
  descanso: "Descanso",
};

/** Always 7 days, Monday first, cleaned up. */
export function sanitizeRoutine(raw: unknown): Routine {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawDays = Array.isArray(r.days) ? r.days : [];
  const byDay = new Map<number, RoutineDay>();
  for (const d of rawDays) {
    const parsed = daySchema.safeParse(d);
    if (!parsed.success || byDay.has(parsed.data.weekday)) continue;
    const day = parsed.data;
    const rest = day.kind === "descanso";
    byDay.set(day.weekday, {
      ...day,
      title: day.title || KIND_TITLE[day.kind],
      minutes: rest ? 0 : day.minutes,
      exercises: rest ? [] : day.exercises,
    });
  }
  const days = WEEKDAYS.map(
    (w) => byDay.get(w.id) ?? { weekday: w.id, kind: "descanso" as const, title: "Descanso", minutes: 0, exercises: [] },
  );
  const source = r.source === "ia" || r.source === "coach" || r.source === "manual" ? r.source : "base";
  return {
    source,
    notes: typeof r.notes === "string" ? r.notes.trim().slice(0, 600) : "",
    days,
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : null,
  };
}

function has(profile: Profile, ...ids: string[]) {
  return ids.some((id) => (profile.equipment as string[]).includes(id));
}

/**
 * A plain starting routine without AI, from the days and equipment in his profile.
 * Strength on the first, middle and last training day; easy cardio on the rest.
 */
export function baseRoutine(profile: Profile): Routine {
  const days = profile.days.length ? profile.days : [...PLAN.gymDays];
  const minutes = profile.minutesPerSession || 60;
  const weights = has(profile, "maquinas", "barra", "mancuernas", "kettlebell") || profile.place === "gym";
  const strengthDays = new Set(
    days.length <= 3 ? days : [days[0], days[Math.floor(days.length / 2)], days[days.length - 1]],
  );
  const cardio = has(profile, "bici")
    ? "Bici suave"
    : has(profile, "eliptica")
      ? "Elíptica suave"
      : has(profile, "caminadora")
        ? "Caminadora en subida"
        : "Caminata a paso rápido";

  // With a knee to look after, keep the knee out of deep bends and lunges.
  const knee = /rodilla/i.test(profile.limits);
  const fullBody = (variant: number): Exercise[] => {
    if (weights) {
      const lower = variant % 2
        ? "Peso muerto rumano"
        : knee
          ? "Sentadilla a caja, poca profundidad"
          : has(profile, "maquinas")
            ? "Prensa de pierna"
            : "Sentadilla goblet";
      const push = variant % 2 ? "Press de hombro sentado" : has(profile, "banco") || has(profile, "maquinas") ? "Press de pecho" : "Flexiones inclinadas";
      const pull = has(profile, "maquinas") ? "Jalón al pecho" : "Remo con mancuerna";
      return [
        { name: "Calentamiento", dose: "8 min", note: "Bici, caminadora o caminar" },
        { name: lower, dose: "3 × 10", note: "Deja 2 repeticiones en el tanque" },
        { name: push, dose: "3 × 10", note: "" },
        { name: pull, dose: "3 × 12", note: "" },
        { name: variant % 2 && !knee ? "Zancadas cortas" : "Puente de glúteo", dose: "3 × 10", note: "" },
        { name: "Plancha", dose: "3 × 30 s", note: "Respira, no aguantes el aire" },
        { name: cardio, dose: `${Math.max(10, minutes - 45)} min`, note: "Puedes hablar mientras lo haces" },
      ];
    }
    return [
      { name: "Calentamiento", dose: "8 min", note: "Caminar y mover brazos" },
      { name: "Sentadilla a silla", dose: "3 × 12", note: knee ? "Solo hasta donde no moleste la rodilla" : "" },
      { name: has(profile, "bandas") ? "Remo con banda" : "Remo con mochila", dose: "3 × 12", note: "" },
      { name: "Flexiones en pared o mesa", dose: "3 × 10", note: "" },
      { name: "Puente de glúteo", dose: "3 × 12", note: "" },
      { name: "Plancha", dose: "3 × 30 s", note: "Respira, no aguantes el aire" },
      { name: cardio, dose: `${Math.max(10, minutes - 40)} min`, note: "Puedes hablar mientras lo haces" },
    ];
  };

  let strengthCount = 0;
  const out: RoutineDay[] = WEEKDAYS.map((w) => {
    if (!days.includes(w.id)) {
      return { weekday: w.id, kind: "descanso", title: "Descanso", minutes: 0, exercises: [] };
    }
    if (strengthDays.has(w.id)) {
      const variant = strengthCount++;
      return {
        weekday: w.id,
        kind: "fuerza",
        title: variant % 2 ? "Cuerpo completo B" : "Cuerpo completo A",
        minutes,
        exercises: fullBody(variant),
      };
    }
    return {
      weekday: w.id,
      kind: "cardio",
      title: "Cardio suave",
      minutes: Math.min(minutes, 45),
      exercises: [
        { name: cardio, dose: `${Math.min(minutes, 40)} min`, note: "Ritmo en que puedes conversar" },
        { name: "Estiramientos", dose: "5 min", note: "" },
      ],
    };
  });
  return {
    source: "base",
    notes:
      "Sube el peso cuando las 3 series te salgan completas dos sesiones seguidas. Con presión alta, nada de aguantar la respiración al empujar.",
    days: out,
    updatedAt: null,
  };
}

export type MetricsForRoutine = {
  weightLb: number | null;
  avgSteps: number | null;
  avgActiveKcal: number | null;
  restingHr: number | null;
  bp: string | null;
  sleepHours: number | null;
  workoutsLast14: number;
};

function fmt(n: number | null, unit = "") {
  return n == null ? "sin dato" : `${Math.round(n)}${unit}`;
}

export function routinePrompt(profile: Profile, metrics: MetricsForRoutine, coachText?: string, g: Goals = OWNER_GOALS) {
  const days = labelsFor(WEEKDAYS, profile.days).join(", ") || "sin definir";
  const place = labelsFor(PLACES, [profile.place])[0] ?? profile.place;
  const equipment = labelsFor(EQUIPMENT, profile.equipment).join(", ") || "nada en particular";
  const likes = labelsFor(ACTIVITIES, profile.likes).join(", ") || "sin preferencia";
  const lines = [
    `Persona: ${personLine(g)}. Peso de ahora: ${fmt(metrics.weightLb, " lb")}.`,
    `Entrena en: ${place}. Equipo: ${equipment}.${profile.equipmentNotes ? ` Además: ${profile.equipmentNotes}.` : ""}`,
    `Días disponibles: ${days}. ${profile.minutesPerSession} min por sesión${profile.timeOfDay ? `, ${profile.timeOfDay}` : ""}.`,
    `Le gusta: ${likes}.`,
    profile.limits ? `Cuidar: ${profile.limits}.` : "Sin lesiones reportadas.",
    `Últimos 14 días (Apple Salud): pasos promedio ${fmt(metrics.avgSteps)}, energía activa ${fmt(metrics.avgActiveKcal, " kcal")}, pulso en reposo ${fmt(metrics.restingHr, " lpm")}, presión ${metrics.bp ?? "sin dato"}, sueño ${metrics.sleepHours == null ? "sin dato" : `${metrics.sleepHours.toFixed(1)} h`}, ${metrics.workoutsLast14} entrenos registrados.`,
  ];
  if (coachText) {
    return `${lines.join("\n")}

Este es el plan que le dio su entrenador. Ordénalo en los 7 días sin cambiar los ejercicios, series ni repeticiones. Solo completa lo que falte (días de descanso, minutos). Si el plan choca con sus días disponibles, respeta el plan del entrenador y dilo en notes.

PLAN DEL ENTRENADOR:
${coachText}`;
  }
  return `${lines.join("\n")}

Arma una rutina semanal para bajar grasa y ganar fuerza, usando SOLO el equipo que tiene y SOLO sus días disponibles (los demás son descanso). Reglas:
- Fuerza de cuerpo completo 2 o 3 días; cardio suave (zona en que puede hablar) los demás días disponibles.
- Intensidad moderada: deja 2 repeticiones en reserva. Con presión alta: nada de aguantar la respiración, nada de cargas máximas ni ejercicios con la cabeza más abajo que el corazón por tiempo largo.
- Si sus pasos promedio son bajos, empieza suave y súbelo poco a poco.
- Respeta lo que tiene que cuidar; cambia el ejercicio en vez de quitar el día.
- Nombres de ejercicios en español, claros para alguien que no es experto.
- Cabe en ${profile.minutesPerSession} minutos por sesión.`;
}

/** What today looks like in his routine. */
export function routineDayFor(routine: Routine, date: string): RoutineDay {
  const weekday = weekdayMon0(date) + 1;
  return (
    routine.days.find((d) => d.weekday === weekday) ?? {
      weekday,
      kind: "descanso",
      title: "Descanso",
      minutes: 0,
      exercises: [],
    }
  );
}

export function kindLabel(kind: DayKind) {
  return KIND_TITLE[kind];
}
