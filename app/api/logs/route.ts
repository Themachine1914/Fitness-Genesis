import { isValidDate, todayDate } from "@/lib/dates";
import { json, requireUser } from "@/lib/http";
import { mergeLogFields } from "@/lib/merge";
import { getStore } from "@/lib/store";
import type { DailyLog } from "@/lib/types";
import { num, parseBedtime, scale15 } from "@/lib/utils";

export async function GET(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const url = new URL(req.url);
  const date = url.searchParams.get("date");
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const store = getStore();
  if (date) {
    if (!isValidDate(date)) return json({ error: "Fecha inválida" }, 400);
    return json({ log: (await store.getLog(date)) ?? null });
  }
  const start = isValidDate(from ?? undefined) ? from! : todayDate();
  const end = isValidDate(to ?? undefined) ? to! : todayDate();
  return json({ logs: await store.listLogs(start, end) });
}

export async function PUT(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as Partial<DailyLog> | null;
  if (!body) return json({ error: "JSON inválido" }, 400);
  const date = isValidDate(body.date) ? body.date : todayDate();
  const incoming: Partial<DailyLog> = {
    date,
    weightLb: num(body.weightLb),
    waistIn: num(body.waistIn),
    bpSystolic: num(body.bpSystolic),
    bpDiastolic: num(body.bpDiastolic),
    pulse: num(body.pulse),
    sleepHours: num(body.sleepHours),
    bedtime: typeof body.bedtime === "string" ? parseBedtime(body.bedtime) : undefined,
    steps: num(body.steps),
    activeCalories: num(body.activeCalories),
    restingHr: num(body.restingHr),
    hrvMs: num(body.hrvMs),
    alcoholDrinks: num(body.alcoholDrinks),
    caloriesManual: num(body.caloriesManual),
    proteinManualG: num(body.proteinManualG),
    mood: scale15(body.mood),
    stress: scale15(body.stress),
    hunger: scale15(body.hunger),
    notes: typeof body.notes === "string" ? body.notes : undefined,
  };
  const store = getStore();
  const current = await store.getLog(date);
  const saved = await store.upsertLog(mergeLogFields(current, incoming, "manual"));
  return json({ log: saved });
}
