import { APICallError, generateText, Output } from "ai";
import { addDays } from "./dates";
import { sanitizeProfile, type Profile } from "./profile";
import { goalsFor, type Goals } from "./goals";
import { todayDate } from "./dates";
import { OWNER_ID } from "./users";
import { baseRoutine, routineModelSchema, routinePrompt, sanitizeRoutine, type MetricsForRoutine, type Routine } from "./routine";
import { gatewayOptions, hasGatewayAuth, visionModel } from "./vision";
import type { DailyLog, HealthStore, Workout } from "./types";

export async function loadProfile(store: HealthStore): Promise<Profile> {
  return sanitizeProfile(await store.getDoc("profile"));
}

/** This person's plan numbers (start and goal weight, dates, age…). */
export function goalsFromProfile(userId: string, profile: Profile): Goals {
  return goalsFor(userId === OWNER_ID, profile, todayDate());
}

export async function loadGoals(store: HealthStore, userId: string): Promise<Goals> {
  return goalsFromProfile(userId, await loadProfile(store));
}

/** Saved routine, or the plain starting one built from the profile. */
export async function loadRoutine(store: HealthStore, profile?: Profile): Promise<{ routine: Routine; saved: boolean }> {
  const raw = await store.getDoc("routine");
  if (raw) return { routine: sanitizeRoutine(raw), saved: true };
  return { routine: baseRoutine(profile ?? (await loadProfile(store))), saved: false };
}

function avg(values: (number | undefined)[]) {
  const v = values.filter((x): x is number => x != null && Number.isFinite(x) && x > 0);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export function metricsForRoutine(logs: DailyLog[], workouts: Workout[], today: string): MetricsForRoutine {
  const from = addDays(today, -13);
  const recent = logs.filter((l) => l.date >= from && l.date < today);
  let weightLb: number | null = null;
  for (let i = logs.length - 1; i >= 0; i--) {
    if (logs[i].weightLb != null) {
      weightLb = logs[i].weightLb!;
      break;
    }
  }
  const sys = avg(recent.map((l) => l.bpSystolic));
  const dia = avg(recent.map((l) => l.bpDiastolic));
  return {
    weightLb,
    avgSteps: avg(recent.map((l) => l.steps)),
    avgActiveKcal: avg(recent.map((l) => l.activeCalories)),
    restingHr: avg(recent.map((l) => l.restingHr)),
    bp: sys && dia ? `${Math.round(sys)}/${Math.round(dia)} promedio` : null,
    sleepHours: avg(recent.map((l) => l.sleepHours)),
    workoutsLast14: workouts.filter((w) => w.date >= from && w.date <= today).length,
  };
}

export class RoutineAiError extends Error {
  status: number;
  constructor(message: string, status = 503) {
    super(message);
    this.status = status;
  }
}

const SYSTEM = `Eres un entrenador personal práctico en República Dominicana. Armas rutinas semanales simples, seguras y que la persona sí pueda cumplir con lo que tiene.
No das consejo médico ni diagnósticos. Si algo depende de su médico (presión, medicación), dilo en notes en una frase.
Responde solo con el objeto estructurado, en español.`;

export async function generateRoutine(opts: {
  profile: Profile;
  metrics: MetricsForRoutine;
  coachText?: string;
  goals?: Goals;
}): Promise<Routine> {
  if (!hasGatewayAuth()) {
    throw new RoutineAiError("La IA no está conectada aquí (falta autenticación del AI Gateway).", 503);
  }
  try {
    const { output } = await generateText({
      model: visionModel(),
      instructions: SYSTEM,
      prompt: routinePrompt(opts.profile, opts.metrics, opts.coachText, opts.goals),
      providerOptions: gatewayOptions(opts.coachText ? "rutina-coach" : "rutina"),
      output: Output.object({ schema: routineModelSchema }),
    });
    return sanitizeRoutine({ ...output, source: opts.coachText ? "coach" : "ia" });
  } catch (err) {
    const status =
      err instanceof APICallError ? err.statusCode : (err as { statusCode?: number } | null)?.statusCode;
    if (status === 429) throw new RoutineAiError("La IA está ocupada. Intenta en un minuto.", 429);
    if (status === 402) throw new RoutineAiError("Se acabaron los créditos del AI Gateway en Vercel.", 402);
    throw new RoutineAiError("No pude armar la rutina con la IA ahora. Intenta de nuevo.", 503);
  }
}
