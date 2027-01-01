import { addDays, eachDate, todayDate } from "@/lib/dates";
import { metricViews } from "@/lib/health-view";
import { json, requireUser } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Every Apple Health metric of the last N days (default 14), day by day, ready to show. */
export async function GET(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const raw = Number(new URL(req.url).searchParams.get("days"));
  const n = Number.isFinite(raw) && raw >= 1 && raw <= 90 ? Math.round(raw) : 14;
  const today = todayDate();
  const from = addDays(today, -(n - 1));
  const store = getStore();
  const [samples, workouts] = await Promise.all([store.listHealthSamples(from, today), store.listWorkouts(addDays(today, -6), today)]);
  const lastSync = samples.length ? samples.reduce((a, s) => (s.start > a ? s.start : a), samples[0].start) : null;
  return json({
    today,
    lastSync,
    days: eachDate(from, today),
    metrics: metricViews(samples, eachDate(from, today)),
    workouts: workouts.sort((a, b) => (b.start ?? b.date).localeCompare(a.start ?? a.date)),
  });
}
