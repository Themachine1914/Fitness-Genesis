import { isValidDate, todayDate } from "@/lib/dates";
import { json, requireUser } from "@/lib/http";
import type { Meal } from "@/lib/types";
import { nid } from "@/lib/utils";
import { rescaleMeal } from "@/lib/meals";

export async function GET(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const url = new URL(req.url);
  const from = url.searchParams.get("from") ?? todayDate();
  const to = url.searchParams.get("to") ?? todayDate();
  if (!isValidDate(from) || !isValidDate(to)) return json({ error: "Fecha inválida" }, 400);
  return json({ meals: await who.store.listMeals(from, to) });
}

export async function POST(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const body = (await req.json().catch(() => null)) as {
    date?: string;
    meal?: Omit<Meal, "id" | "date" | "createdAt"> & { photoThumb?: string };
  } | null;
  if (!body?.meal) return json({ error: "Falta la comida" }, 400);
  const date = isValidDate(body.date) ? body.date : todayDate();
  const meal: Meal = {
    id: nid("meal"),
    date,
    mealType: body.meal.mealType,
    description: body.meal.description,
    items: body.meal.items,
    calories: body.meal.calories,
    proteinG: body.meal.proteinG,
    carbsG: body.meal.carbsG,
    fatG: body.meal.fatG,
    sodiumMg: body.meal.sodiumMg,
    answers: body.meal.answers ?? {},
    photoThumb: body.meal.photoThumb,
    usedAi: Boolean(body.meal.usedAi),
    createdAt: new Date().toISOString(),
  };
  return json({ meal: await who.store.addMeal(meal) });
}

export async function DELETE(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return json({ error: "Falta id" }, 400);
  await who.store.deleteMeal(id);
  return json({ ok: true });
}

/** Changes how much of each item he ate ({ id, date, scales }): 3 = three times what he first logged. */
export async function PATCH(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const body = (await req.json().catch(() => null)) as { id?: string; date?: string; scales?: unknown } | null;
  if (!body?.id || !isValidDate(body.date)) return json({ error: "Falta la comida" }, 400);
  const scales = Array.isArray(body.scales) ? body.scales.map((v) => Number(v)) : [];
  if (!scales.length || scales.some((v) => !Number.isFinite(v) || v <= 0 || v > 20)) {
    return json({ error: "Cantidad no válida" }, 400);
  }
  const store = who.store;
  const meal = (await store.listMeals(body.date!, body.date!)).find((m) => m.id === body.id);
  if (!meal) return json({ error: "No encontré esa comida" }, 404);
  return json({ meal: await store.updateMeal(rescaleMeal(meal, scales)) });
}
