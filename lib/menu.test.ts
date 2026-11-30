import { test } from "node:test";
import assert from "node:assert/strict";
import {
  alcoholNightAllowed,
  committedNutrition,
  itemsInGroup,
  menuItemById,
  MENU_GROUPS,
  suggestForDay,
} from "./menu";

test("each menu group has 5–8 Dominican options", () => {
  for (const g of MENU_GROUPS) {
    const n = itemsInGroup(g.id).length;
    assert.ok(n >= 5 && n <= 8, `${g.id} has ${n}`);
  }
});

test("Michelob Ultra is ~95 kcal / 12 oz", () => {
  const ultra = menuItemById("alc-michelob-ultra");
  assert.ok(ultra);
  assert.equal(ultra!.calories, 95);
  assert.equal(ultra!.carbsG, 2.6);
});

test("suggestions fill remaining meals and prefer protein", () => {
  const tips = suggestForDay({
    date: "2026-11-30",
    eaten: [{ mealType: "desayuno", calories: 220, proteinG: 18 }],
    planned: [],
    calorieTarget: 2200,
    proteinTarget: 180,
  });
  const groups = tips.map((t) => t.group);
  assert.ok(groups.includes("almuerzo"));
  assert.ok(groups.includes("cena"));
  assert.ok(groups.includes("merienda"));
  assert.ok(!groups.includes("desayuno"));
  const lunch = tips.find((t) => t.group === "almuerzo")!;
  assert.ok(lunch.item.proteinG >= 30);
});

test("committed nutrition prefers photo over planned for the same meal", () => {
  const n = committedNutrition(
    [{ mealType: "almuerzo", calories: 500, proteinG: 40 }],
    [
      { mealType: "almuerzo", calories: 580, proteinG: 42 },
      { mealType: "cena", calories: 380, proteinG: 36 },
    ],
  );
  assert.equal(n.calories, 880);
  assert.equal(n.proteinG, 76);
});

test("alcohol off Sun/Tue/Thu nights", () => {
  assert.equal(alcoholNightAllowed("2026-11-30"), true);
  assert.equal(alcoholNightAllowed("2026-12-01"), false);
  assert.equal(alcoholNightAllowed("2026-12-03"), false);
  assert.equal(alcoholNightAllowed("2026-12-06"), false);
});
