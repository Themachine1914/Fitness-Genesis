import type { HealthStore } from "@/lib/types";
import { avoidWords, sanitizeProfile } from "@/lib/profile";
import { eachDate, isValidDate, todayDate } from "@/lib/dates";
import { isDayPlanStyle, isSplitScenario, splitForScenario } from "@/lib/day-plans";
import { json, requireUser } from "@/lib/http";
import { alcoholProducts, sanitizeAlcoholShopping, sanitizeBudgetRd } from "@/lib/products";
import { aggregateShopping, budgetStatus, shoppingRange } from "@/lib/shopping";

function parseWeeks(value: string | null | undefined): 1 | 2 {
  return Number(value) === 2 ? 2 : 1;
}

export async function GET(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const url = new URL(req.url);
  const weeks = parseWeeks(url.searchParams.get("weeks"));
  const rawFrom = url.searchParams.get("from") ?? todayDate();
  const from = isValidDate(rawFrom) ? rawFrom : todayDate();
  return json(await comprasSnapshot(who.store, from, weeks));
}

export async function PUT(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const body = (await req.json().catch(() => null)) as {
    from?: string;
    weeks?: number | string;
    productId?: string;
    bought?: boolean;
    weeklyBudgetRd?: number | null;
    alcoholShopping?: string[];
    alcoholProductId?: string;
    alcoholIncluded?: boolean;
  } | null;
  if (!body) return json({ error: "JSON inválido" }, 400);
  const weeks = parseWeeks(String(body.weeks ?? 1));
  const from = isValidDate(body.from) ? body.from : todayDate();
  const store = who.store;
  const { from: rangeStart } = shoppingRange(from, weeks);

  if (body.weeklyBudgetRd !== undefined || body.alcoholShopping !== undefined || body.alcoholProductId) {
    const settings = await store.getSettings();
    let alcohol = settings.alcoholShopping;
    if (body.alcoholShopping) alcohol = sanitizeAlcoholShopping(body.alcoholShopping);
    if (body.alcoholProductId) {
      const allowed = new Set(alcoholProducts().map((p) => p.id));
      if (!allowed.has(body.alcoholProductId)) return json({ error: "Bebida no válida" }, 400);
      const set = new Set(alcohol);
      if (body.alcoholIncluded) set.add(body.alcoholProductId);
      else set.delete(body.alcoholProductId);
      alcohol = [...set];
    }
    await store.updateSettings({
      weeklyBudgetRd: body.weeklyBudgetRd !== undefined ? sanitizeBudgetRd(body.weeklyBudgetRd) : undefined,
      alcoholShopping: alcohol,
    });
  }

  if (body.productId && typeof body.bought === "boolean") {
    await store.upsertShoppingCheck({
      productId: body.productId,
      rangeStart,
      weeks,
      bought: body.bought,
      updatedAt: new Date().toISOString(),
    });
  }

  return json(await comprasSnapshot(who.store, from, weeks));
}

async function comprasSnapshot(store: HealthStore, from: string, weeks: 1 | 2) {
  const { from: rangeStart, to } = shoppingRange(from, weeks);
  const dates = eachDate(rangeStart, to);
  const [settings, planned, checks, dayFoods] = await Promise.all([
    store.getSettings(),
    store.listPlanned(rangeStart, to),
    store.listShoppingChecks(rangeStart, weeks),
    Promise.all(dates.map((d) => store.getDayFood(d))),
  ]);
  const profile = sanitizeProfile(await store.getDoc("profile").catch(() => undefined));
  const chosenByDate: Record<string, string | null> = {};
  for (const row of dayFoods) {
    if (row?.chosenStyle && isDayPlanStyle(row.chosenStyle)) chosenByDate[row.date] = row.chosenStyle;
  }
  for (const meal of planned) {
    if (meal.dayStyle && isDayPlanStyle(meal.dayStyle) && !chosenByDate[meal.date]) {
      chosenByDate[meal.date] = meal.dayStyle;
    }
  }
  const list = aggregateShopping({
    from: rangeStart,
    weeks,
    calorieTarget: settings.calorieTarget,
    proteinTarget: settings.proteinTargetG,
    split: splitForScenario(settings.splitScenario, settings.mealSplit),
    includeAlcohol: settings.alcoholShopping,
    chosenByDate,
    avoid: avoidWords(profile.foodsNo),
  });
  const bought = new Set(checks.filter((c) => c.bought).map((c) => c.productId));
  const budget = budgetStatus(list.totalRd, settings.weeklyBudgetRd, weeks);
  return {
    list,
    bought: [...bought],
    budget,
    weeklyBudgetRd: settings.weeklyBudgetRd,
    alcoholShopping: settings.alcoholShopping,
    alcoholOptions: alcoholProducts(),
    splitScenario: isSplitScenario(settings.splitScenario) ? settings.splitScenario : "balanceado",
  };
}
