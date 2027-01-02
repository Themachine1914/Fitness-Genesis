import { todayDate } from "@/lib/dates";
import { sanitizeSwaps } from "@/lib/exercise-swaps";
import { json, requireUser } from "@/lib/http";
import { routineDayFor, sanitizeRoutine } from "@/lib/routine";

/** { date, from, to }: changes one exercise for today only. `to: null` goes back to the routine's own. */
export async function PUT(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const body = (await req.json().catch(() => null)) as { date?: unknown; from?: unknown; to?: unknown } | null;
  const today = todayDate();
  if (body?.date !== today) return json({ error: "Ya es otro día. Abre Hoy otra vez." }, 409);
  const from = typeof body.from === "string" ? body.from : "";
  const to = typeof body.to === "string" ? body.to.trim().slice(0, 80) : null;
  if (body.to != null && !to) return json({ error: "Escribe el ejercicio." }, 400);

  const doc = await who.store.getDoc("routine");
  if (!doc || !routineDayFor(sanitizeRoutine(doc), today).exercises.some((e) => e.name === from)) {
    return json({ error: "Ese ejercicio no está en la rutina de hoy." }, 404);
  }
  // Yesterday's changes are dropped here: only today's are kept.
  const swaps = sanitizeSwaps(await who.store.getDoc("swaps"), today);
  delete swaps.to[from];
  if (to && to !== from) swaps.to[from] = to;
  await who.store.putDoc("swaps", swaps);
  return json({ ok: true });
}
