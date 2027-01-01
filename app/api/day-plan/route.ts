import { isValidDate, todayDate } from "@/lib/dates";
import { DAY_MEAL_TYPES, isDayPlanStyle, isSplitScenario, scaleItem, scaledToPlanned, splitForScenario } from "@/lib/day-plans";
import { dayPlanSnapshot } from "@/lib/day-plan-state";
import { json, requireUser } from "@/lib/http";
import { groupDef, menuItemById } from "@/lib/menu";
import type { PlannedMeal } from "@/lib/types";
import { nid } from "@/lib/utils";

export async function GET(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const date = new URL(req.url).searchParams.get("date") ?? todayDate();
  if (!isValidDate(date)) return json({ error: "Fecha inválida" }, 400);
  return json(await dayPlanSnapshot(who.store, date));
}

export async function PUT(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const body = (await req.json().catch(() => null)) as {
    date?: string;
    calorieTarget?: number;
    splitScenario?: string;
  } | null;
  const date = isValidDate(body?.date) ? body!.date! : todayDate();
  const store = who.store;
  const current = await store.getDayFood(date);
  const settings = await store.getSettings();
  const kcalRaw = body?.calorieTarget;
  const kcal =
    kcalRaw != null
      ? Number(kcalRaw)
      : (current?.calorieTarget ?? settings.calorieTarget);
  if (!Number.isFinite(kcal) || kcal < 800 || kcal > 4000) {
    return json({ error: "kcal de hoy inválidas" }, 400);
  }
  const splitScenario = isSplitScenario(body?.splitScenario)
    ? body!.splitScenario
    : (current?.splitScenario ?? settings.splitScenario);
  if (isSplitScenario(body?.splitScenario)) {
    await store.updateSettings({
      splitScenario: body.splitScenario,
      mealSplit: splitForScenario(body.splitScenario),
    });
  }
  await store.upsertDayFood({
    date,
    calorieTarget: Math.round(kcal),
    chosenStyle: current?.chosenStyle ?? null,
    splitScenario,
    updatedAt: new Date().toISOString(),
  });
  return json(await dayPlanSnapshot(who.store, date));
}

export async function POST(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const body = (await req.json().catch(() => null)) as {
    date?: string;
    style?: string;
    swap?: { menuItemId?: string };
  } | null;
  const date = isValidDate(body?.date) ? body!.date! : todayDate();
  const store = who.store;

  if (body?.swap?.menuItemId) {
    const item = menuItemById(body.swap.menuItemId);
    if (!item) return json({ error: "Opción no válida" }, 400);
    const mealType = groupDef(item.group).mealType;
    if (mealType === "otro") return json({ error: "Esa opción no es una comida del día" }, 400);
    const snap = await dayPlanSnapshot(who.store, date);
    const current = snap.planned.find((p) => p.mealType === mealType);
    const slot = item.group as keyof typeof snap.budgets;
    const budget = current?.calories ?? snap.budgets[slot] ?? item.calories;
    const scaled = scaleItem(item, budget);
    const next: PlannedMeal = {
      id: nid("plan"),
      date,
      mealType,
      menuItemId: item.id,
      name: scaled.name,
      portion: scaled.portion,
      calories: scaled.calories,
      proteinG: scaled.proteinG,
      scale: scaled.scale,
      lowSodium: scaled.lowSodium,
      dayStyle: current?.dayStyle ?? snap.chosenStyle ?? undefined,
      createdAt: new Date().toISOString(),
    };
    await store.replacePlannedMeals(date, [mealType], [next]);
    if (current) await store.recordPref(current.menuItemId, "swapOut");
    await store.recordPref(item.id, "swapIn");
    await store.recordPref(item.id, "pick");
    return json(await dayPlanSnapshot(who.store, date));
  }

  if (!isDayPlanStyle(body?.style)) return json({ error: "Plan no válido" }, 400);
  const snap = await dayPlanSnapshot(who.store, date);
  const generated = snap.generated.find((p) => p.id === body!.style);
  if (!generated) return json({ error: "Plan no válido" }, 400);

  const meals = generated.meals.map((m) => scaledToPlanned(date, m, generated.id));
  await store.replacePlannedMeals(date, DAY_MEAL_TYPES, meals);
  await store.upsertDayFood({
    date,
    calorieTarget: snap.calorieTarget,
    chosenStyle: generated.id,
    splitScenario: snap.splitScenario ?? snap.dayFood.splitScenario,
    updatedAt: new Date().toISOString(),
  });
  await Promise.all(generated.meals.map((m) => store.recordPref(m.menuItemId, "pick")));
  return json(await dayPlanSnapshot(who.store, date));
}
