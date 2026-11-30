import { test } from "node:test";
import assert from "node:assert/strict";
import {
  generateDayPlans,
  prefRank,
  sanitizeSplit,
  similarSwaps,
  slotBudgets,
} from "./day-plans";

test("default split is 25/40/25/10 and lunch is the largest slot", () => {
  const split = sanitizeSplit(undefined);
  assert.deepEqual(split, { desayuno: 25, almuerzo: 40, cena: 25, merienda: 10 });
  const { budgets } = slotBudgets(2200, split, "2026-11-30");
  assert.ok(budgets.almuerzo > budgets.desayuno);
  assert.ok(budgets.almuerzo > budgets.cena);
  assert.ok(budgets.desayuno > budgets.merienda);
  assert.equal(budgets.desayuno + budgets.almuerzo + budgets.cena + budgets.merienda, 2200);
});

test("rest days drop merienda and still sum to the target", () => {
  const { slots, budgets } = slotBudgets(2200, sanitizeSplit(undefined), "2026-12-01");
  assert.deepEqual(slots, ["desayuno", "almuerzo", "cena"]);
  assert.equal(budgets.desayuno + budgets.almuerzo + budgets.cena, 2200);
});

test("builds 3 distinct ready-made day plans scaled toward the kcal slots", () => {
  const plans = generateDayPlans({ date: "2026-11-30", calorieTarget: 2200, proteinTarget: 180 });
  assert.equal(plans.length, 3);
  assert.deepEqual(
    plans.map((p) => p.id),
    ["criollo", "proteina", "ligero"],
  );
  const lunches = new Set(plans.map((p) => p.meals.find((m) => m.group === "almuerzo")?.menuItemId));
  assert.ok(lunches.size >= 2, "plans should not share the same lunch");
  for (const plan of plans) {
    const lunch = plan.meals.find((m) => m.group === "almuerzo")!;
    const breakfast = plan.meals.find((m) => m.group === "desayuno")!;
    assert.ok(lunch.calories > breakfast.calories);
    assert.ok(plan.meals.every((m) => m.portion && m.calories > 0));
    assert.ok(plan.calories > 1100 && plan.calories < 3000);
    if (plan.id !== "ligero") assert.ok(plan.calories > 1700);
  }
  const protein = plans.find((p) => p.id === "proteina")!;
  assert.ok(protein.proteinG >= 140, `protein plan only ${protein.proteinG} g`);
});

test("favorites rank higher in future plans", () => {
  const favorite = "alm-atun-ensalada";
  const plans = generateDayPlans({
    date: "2026-11-30",
    calorieTarget: 2200,
    prefs: { [favorite]: { menuItemId: favorite, picks: 12, swapsIn: 4, swapsOut: 0 } },
  });
  const lunchIds = plans.map((p) => p.meals.find((m) => m.group === "almuerzo")?.menuItemId);
  assert.ok(lunchIds.includes(favorite));
  assert.ok(prefRank(favorite, { [favorite]: { menuItemId: favorite, picks: 12, swapsIn: 4, swapsOut: 0 } }) > 0);
});

test("swap list keeps similar kcal and excludes the current item", () => {
  const plans = generateDayPlans({ date: "2026-11-30", calorieTarget: 2200 });
  const lunch = plans[0]!.meals.find((m) => m.group === "almuerzo")!;
  const swaps = similarSwaps(lunch);
  assert.ok(swaps.length >= 2);
  assert.ok(swaps.every((s) => s.menuItemId !== lunch.menuItemId));
  assert.ok(swaps.every((s) => Math.abs(s.calories - lunch.calories) / lunch.calories <= 0.35));
});
