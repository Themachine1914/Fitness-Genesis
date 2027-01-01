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
/**
 * One line per request in the Vercel logs, to see each sync from outside.
 * Counts, days, size and the reason for a failure only: never the token or any health value.
 */
function logSync(status: number, fields: Record<string, unknown>) {
  const line = JSON.stringify({ tag: "health-import", status, ...fields });
  if (status >= 500) console.error(line);
  else if (status >= 400) console.warn(line);
  else console.info(line);
}

export async function POST(req: Request) {
  const bytes = Number(req.headers.get("content-length")) || undefined;
  const denied = requireIngest(req);
  if (denied) {
    const auth = req.headers.get("authorization") ?? "";
    logSync(401, {
      reason: !auth ? "sin encabezado Authorization" : auth.startsWith("Bearer ") && auth.length > 7 ? "token no coincide" : "encabezado sin 'Bearer <token>'",
      bytes,
    });
    return denied;
  }

  const raw = await req.json().catch(() => null);
  if (raw == null || typeof raw !== "object") {
    logSync(400, { reason: "JSON inválido", bytes });
    return json({ error: "JSON inválido" }, 400);
  }

  const parsed = parseHealthImport(raw);
  const warnings = [...parsed.warnings];
  const store = getStore();

  let samplesSaved = 0;
  try {
    samplesSaved = await store.upsertHealthSamples(parsed.samples);
  } catch (err) {
    const reason = err instanceof Error ? err.message : "error";
    logSync(500, { reason: `base de datos: ${reason}`, origin: parsed.origin, samples: parsed.samples.length, bytes });
    return json({ error: `No se guardaron las lecturas: ${reason}` }, 500);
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

  logSync(200, {
    origin: parsed.origin,
    samples: samplesSaved,
    workouts: workoutsSaved,
    days: days.length ? `${days[0]}..${days[days.length - 1]} (${days.length})` : "ninguno",
    warnings: warnings.length,
    bytes,
  });
  return json({ ok: true, origin: parsed.origin, samples: samplesSaved, workouts: workoutsSaved, days, warnings });
}
