import { dailyFromSamples, parseHealthImport, touchedDays } from "@/lib/health-import";
import { json, requireIngest } from "@/lib/http";
import { logHasValues, mergeLogFields } from "@/lib/merge";
import { getStore } from "@/lib/store";

export const maxDuration = 60;

/**
 * Apple Health → Bitácora.
 * Health Auto Export (REST API automation, JSON v2) and, later, the native app post here
 * with `Authorization: Bearer INGEST_TOKEN`. Resending the same data updates, never duplicates.
 */
export async function POST(req: Request) {
  const denied = requireIngest(req);
  if (denied) return denied;

  const raw = await req.json().catch(() => null);
  if (raw == null || typeof raw !== "object") return json({ error: "JSON inválido" }, 400);

  const parsed = parseHealthImport(raw);
  const warnings = [...parsed.warnings];
  const store = getStore();

  let samplesSaved = 0;
  try {
    samplesSaved = await store.upsertHealthSamples(parsed.samples);
  } catch (err) {
    return json({ error: `No se guardaron las lecturas: ${err instanceof Error ? err.message : "error"}` }, 500);
  }

  let workoutsSaved = 0;
  for (const w of parsed.workouts) {
    try {
      await store.upsertWorkout(w);
      workoutsSaved++;
    } catch (err) {
      warnings.push(`workout ${w.type} no guardado: ${err instanceof Error ? err.message : "error"}`);
    }
  }

  // Rebuild each touched day from everything stored for it, not just this batch.
  const days = touchedDays(parsed);
  const sampleDays = [...new Set(parsed.samples.map((s) => s.day))].sort();
  if (sampleDays.length) {
    try {
      const stored = await store.listHealthSamples(sampleDays[0], sampleDays[sampleDays.length - 1]);
      for (const day of sampleDays) {
        const fields = dailyFromSamples(day, stored);
        if (!logHasValues(fields)) continue;
        const current = await store.getLog(day);
        await store.upsertLog(mergeLogFields(current, fields, "apple_health"));
      }
    } catch (err) {
      warnings.push(`resumen del día no actualizado: ${err instanceof Error ? err.message : "error"}`);
    }
  }

  try {
    await store.recordHealthImport({
      origin: parsed.origin,
      samples: samplesSaved,
      workouts: workoutsSaved,
      days,
      warnings,
    });
  } catch {
    // The import log is only for troubleshooting; never fail the sync over it.
  }

  return json({ ok: true, origin: parsed.origin, samples: samplesSaved, workouts: workoutsSaved, days, warnings });
}
