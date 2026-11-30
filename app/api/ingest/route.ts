import { todayDate } from "@/lib/dates";
import { logHasValues, mergeLogFields, parseIngest } from "@/lib/merge";
import { json, requireIngest } from "@/lib/http";
import { getStore } from "@/lib/store";

export async function POST(req: Request) {
  const denied = requireIngest(req);
  if (denied) return denied;

  const raw = await req.json().catch(() => null);
  if (raw == null) return json({ error: "JSON inválido" }, 400);

  const payload = Array.isArray(raw) ? { workouts: raw } : raw;
  if (typeof payload !== "object") return json({ error: "JSON inválido" }, 400);

  let parsed;
  try {
    parsed = parseIngest(payload);
  } catch (err) {
    parsed = {
      date: todayDate(),
      log: {},
      workouts: [],
      warnings: [`ingesta parcial: ${err instanceof Error ? err.message : "error"}`],
    };
  }

  const { date, log, workouts } = parsed;
  const warnings = [...parsed.warnings];
  const store = getStore();
  let saved = null;
  try {
    if (logHasValues(log)) {
      const current = await store.getLog(date);
      saved = await store.upsertLog(mergeLogFields(current, log, "apple_health"));
    } else {
      saved = (await store.getLog(date)) ?? null;
    }
  } catch (err) {
    warnings.push(`log no guardado: ${err instanceof Error ? err.message : "error"}`);
  }

  const savedWorkouts = [];
  for (const w of workouts) {
    try {
      savedWorkouts.push(await store.upsertWorkout(w));
    } catch (err) {
      warnings.push(`workout ${w.type} no guardado: ${err instanceof Error ? err.message : "error"}`);
    }
  }

  return json({
    ok: true,
    date,
    log: saved,
    workouts: savedWorkouts,
    warnings,
  });
}

export async function DELETE(req: Request) {
  const denied = requireIngest(req);
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id") ?? new URL(req.url).searchParams.get("workout_id");
  if (!id) return json({ error: "Falta id" }, 400);
  await getStore().deleteWorkout(id);
  return json({ ok: true, deleted: id });
}
