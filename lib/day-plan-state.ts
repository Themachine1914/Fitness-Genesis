import { isHomeCookDay } from "./menu";
import { generateDayPlans, splitForScenario, slotBudgets } from "./day-plans";
import { getStore } from "./store";
import { avoidWords, sanitizeProfile } from "./profile";
import type { DayFood, Meal, PlannedMeal } from "./types";

export async function dayPlanSnapshot(date: string) {
  const store = getStore();
  const [settings, stored, planned, meals, prefs] = await Promise.all([
    store.getSettings(),
    store.getDayFood(date),
    store.listPlanned(date, date),
    store.listMeals(date, date),
    store.getPrefs(),
  ]);
  const profile = sanitizeProfile(await store.getDoc("profile").catch(() => undefined));
  const splitScenario = stored?.splitScenario ?? settings.splitScenario ?? "balanceado";
  const split = splitForScenario(splitScenario, settings.mealSplit);
  const calorieTarget = stored?.calorieTarget ?? settings.calorieTarget;
  const proteinTargetG = settings.proteinTargetG;
  const generated = generateDayPlans({
    date,
    calorieTarget,
    proteinTarget: proteinTargetG,
    split,
    prefs,
    homeCook: isHomeCookDay(date),
    avoid: avoidWords(profile.foodsNo),
  });
  const { slots, budgets } = slotBudgets(calorieTarget, split, date);
  const dayFood: DayFood = {
    date,
    calorieTarget,
    chosenStyle: stored?.chosenStyle ?? null,
    splitScenario,
    updatedAt: stored?.updatedAt ?? new Date().toISOString(),
  };
  const plannedTotals = sumNutrition(planned);
  const eatenTotals = sumNutrition(meals);
  return {
    date,
    calorieTarget,
    defaultCalorieTarget: settings.calorieTarget,
    proteinTargetG,
    split,
    splitScenario,
    slots,
    budgets,
    generated,
    chosenStyle: dayFood.chosenStyle,
    persisted: Boolean(stored),
    planned,
    meals,
    plannedTotals,
    eatenTotals,
    prefs,
    dayFood,
  };
}

function sumNutrition(rows: Array<Pick<PlannedMeal | Meal, "calories" | "proteinG">>) {
  return rows.reduce(
    (a, r) => ({ calories: a.calories + r.calories, proteinG: a.proteinG + r.proteinG }),
    { calories: 0, proteinG: 0 },
  );
}
