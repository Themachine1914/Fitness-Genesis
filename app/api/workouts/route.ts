import { isValidDate, todayDate } from "@/lib/dates";
import { json, requireUser } from "@/lib/http";
import { normalizeWorkout } from "@/lib/merge";
import { parseDistanceKm, parseDurationMin, parseEnergyKcal, parseFlexibleDateTime, parseHeartRate } from "@/lib/parse-qty";
import { inferSport, isSportId } from "@/lib/sports";
import { getStore } from "@/lib/store";
import { nid, num } from "@/lib/utils";

export async function GET(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const url = new URL(req.url);
  const from = url.searchParams.get("from") ?? todayDate();
  const to = url.searchParams.get("to") ?? todayDate();
  if (!isValidDate(from) || !isValidDate(to)) return json({ error: "Fecha inválida" }, 400);
  return json({ workouts: await getStore().listWorkouts(from, to) });
}

export async function POST(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as {
    date?: string;
    sport?: string;
    type?: string;
    title?: string;
    durationMin?: number | string;
    duration?: number | string;
    avgHr?: number | string;
    maxHr?: number | string;
    rpe?: number;
    distanceKm?: number | string;
    distance?: number | string;
    paceMinPerKm?: number;
    speedKmh?: number;
    laps?: number;
    indoor?: boolean;
    notes?: string;
    start?: string;
    activeKcal?: number | string;
    kcal?: number | string;
  } | null;
  const sport = isSportId(body?.sport) ? body!.sport : inferSport(body?.type || body?.title);
  const type = (body?.type || body?.title || sport).trim();
  if (!type) return json({ error: "Falta el deporte" }, 400);
  const date = isValidDate(body?.date) ? body!.date! : todayDate();
  const durationMin = parseDurationMin(body?.durationMin ?? body?.duration);
  const distanceKm = parseDistanceKm(body?.distanceKm ?? body?.distance);
  const start = parseFlexibleDateTime(body?.start);
  const workout = await getStore().upsertWorkout(
    normalizeWorkout({
      id: nid("wo"),
      date,
      sport,
      type,
      title: body?.title,
      durationMin,
      avgHr: parseHeartRate(body?.avgHr) ?? num(body?.avgHr),
      maxHr: parseHeartRate(body?.maxHr),
      rpe: num(body?.rpe),
      distanceKm,
      paceMinPerKm: num(body?.paceMinPerKm),
      speedKmh: num(body?.speedKmh),
      laps: num(body?.laps),
      indoor: body?.indoor,
      activeKcal: parseEnergyKcal(body?.activeKcal ?? body?.kcal),
      notes: body?.notes,
      start: start ?? body?.start,
      source: "manual",
    }),
  );
  return json({ workout });
}

export async function DELETE(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return json({ error: "Falta id" }, 400);
  await getStore().deleteWorkout(id);
  return json({ ok: true });
}
