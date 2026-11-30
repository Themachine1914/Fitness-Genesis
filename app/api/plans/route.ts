import { isValidDate, todayDate } from "@/lib/dates";
import { json, requireUser } from "@/lib/http";
import { groupDef, menuItemById } from "@/lib/menu";
import { getStore } from "@/lib/store";
import type { PlannedMeal } from "@/lib/types";
import { nid } from "@/lib/utils";

export async function GET(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const url = new URL(req.url);
  const from = url.searchParams.get("from") ?? todayDate();
  const to = url.searchParams.get("to") ?? todayDate();
  if (!isValidDate(from) || !isValidDate(to)) return json({ error: "Fecha inválida" }, 400);
  return json({ plans: await getStore().listPlanned(from, to) });
}

export async function POST(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as { date?: string; menuItemId?: string } | null;
  const item = body?.menuItemId ? menuItemById(body.menuItemId) : undefined;
  if (!item) return json({ error: "Opción no válida" }, 400);
  const date = isValidDate(body?.date) ? body!.date! : todayDate();
  const mealType = groupDef(item.group).mealType;
  const store = getStore();
  const existing = await store.listPlanned(date, date);
  const replaced = mealType === "otro" ? undefined : existing.find((p) => p.mealType === mealType);
  if (replaced) {
    await store.deletePlanned(replaced.id);
    await store.recordPref(replaced.menuItemId, "swapOut");
    await store.recordPref(item.id, "swapIn");
  }
  await store.recordPref(item.id, "pick");
  const plan: PlannedMeal = {
    id: nid("plan"),
    date,
    mealType,
    menuItemId: item.id,
    name: item.name,
    portion: item.portion,
    calories: item.calories,
    proteinG: item.proteinG,
    lowSodium: item.lowSodium,
    createdAt: new Date().toISOString(),
  };
  return json({ plan: await store.addPlanned(plan), item });
}

export async function DELETE(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return json({ error: "Falta id" }, 400);
  await getStore().deletePlanned(id);
  return json({ ok: true });
}
