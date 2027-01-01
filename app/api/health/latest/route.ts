import { addDays, todayDate } from "@/lib/dates";
import { json, requireUser } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Latest reading of every Apple Health metric that arrived in the last 14 days. */
export async function GET() {
  const denied = await requireUser();
  if (denied) return denied;
  const today = todayDate();
  const samples = await getStore().listHealthSamples(addDays(today, -13), today);
  const latest = new Map<string, (typeof samples)[number]>();
  for (const s of samples) latest.set(s.metric, s); // ordered by start, so the last one wins
  const lastSync = samples.length ? samples[samples.length - 1].start : null;
  return json({
    today,
    lastSync,
    metrics: [...latest.values()].map((s) => ({
      metric: s.metric,
      value: s.value ?? null,
      unit: s.unit,
      day: s.day,
      start: s.start,
      extra: s.extra ?? null,
    })),
  });
}
