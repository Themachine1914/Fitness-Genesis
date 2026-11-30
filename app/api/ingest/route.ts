import { mergeLogFields, parseIngest } from "@/lib/merge";
import { json, requireIngest } from "@/lib/http";
import { getStore } from "@/lib/store";
import type { IngestPayload } from "@/lib/types";

export async function POST(req: Request) {
  const denied = requireIngest(req);
  if (denied) return denied;

  const payload = (await req.json().catch(() => null)) as IngestPayload | null;
  if (!payload || typeof payload !== "object") {
    return json({ error: "JSON inválido" }, 400);
  }

  const { date, log, workouts } = parseIngest(payload);
  const store = getStore();
  const current = await store.getLog(date);
  const saved = await store.upsertLog(mergeLogFields(current, log, "apple_health"));
  const savedWorkouts = [];
  for (const w of workouts) {
    savedWorkouts.push(await store.upsertWorkout(w));
  }

  return json({
    ok: true,
    date,
    log: saved,
    workouts: savedWorkouts,
  });
}
