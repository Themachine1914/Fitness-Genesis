import { addDays, todayDate } from "@/lib/dates";
import { json, requireUser } from "@/lib/http";
import { generateRoutine, goalsFromProfile, loadProfile, loadRoutine, metricsForRoutine, RoutineAiError } from "@/lib/plan-docs";
import { baseRoutine, sanitizeRoutine } from "@/lib/routine";

export const maxDuration = 60;

export async function GET() {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const store = who.store;
  const profile = await loadProfile(store);
  const { routine, saved } = await loadRoutine(store, profile);
  return json({ routine, saved, profile });
}

/** Builds a draft (not saved): `ia` from profile + metrics, `coach` from pasted text, `base` without AI. */
export async function POST(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const body = (await req.json().catch(() => null)) as { mode?: string; coachText?: string } | null;
  const mode = body?.mode === "coach" ? "coach" : body?.mode === "base" ? "base" : "ia";
  const coachText = typeof body?.coachText === "string" ? body.coachText.trim().slice(0, 6000) : "";
  if (mode === "coach" && coachText.length < 10) {
    return json({ error: "Pega el plan de tu entrenador primero." }, 400);
  }
  const store = who.store;
  const profile = await loadProfile(store);
  if (mode === "base") return json({ routine: baseRoutine(profile) });
  const today = todayDate();
  const from = addDays(today, -27);
  const [logs, workouts] = await Promise.all([store.listLogs(from, today), store.listWorkouts(from, today)]);
  try {
    const routine = await generateRoutine({
      profile,
      metrics: metricsForRoutine(logs, workouts, today),
      coachText: mode === "coach" ? coachText : undefined,
      goals: goalsFromProfile(who.userId, profile),
    });
    return json({ routine });
  } catch (err) {
    const status = err instanceof RoutineAiError ? err.status : 503;
    console.error(JSON.stringify({ tag: "routine-ai", mode, status }));
    return json({ error: err instanceof Error ? err.message : "Error con la IA" }, status);
  }
}

export async function PUT(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "JSON inválido" }, 400);
  const routine = sanitizeRoutine((body as { routine?: unknown }).routine);
  const data: Record<string, unknown> = { ...routine };
  delete data.updatedAt;
  try {
    const saved = await who.store.putDoc("routine", data);
    return json({ routine: sanitizeRoutine(saved), saved: true });
  } catch (err) {
    console.error("routine save failed", err);
    return json({ error: "No se pudo guardar. ¿Ya corriste la migración 009 en Supabase?" }, 500);
  }
}
