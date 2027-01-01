import { test } from "node:test";
import assert from "node:assert/strict";
import { applyClarifications, mockDominicanEstimate } from "./meals";

test("clarifications scale portion and add fried oil plus soda", () => {
  const base = mockDominicanEstimate("almuerzo");
  const large = applyClarifications(base, { portion: "large", oil: "none", drink: "water" });
  assert.ok(large.calories > base.calories);
  const fried = applyClarifications(base, { portion: "normal", oil: "fried", drink: "soda" });
  assert.ok(fried.calories >= base.calories + 180 + 140);
  assert.ok(fried.items.some((i) => i.name.toLowerCase().includes("aceite")));
  assert.ok(fried.items.some((i) => i.name.toLowerCase().includes("refresco")));
});

test("demo dominican lunch includes arroz and habichuelas", () => {
  const meal = mockDominicanEstimate("almuerzo");
  const names = meal.items.map((i) => i.name.toLowerCase()).join(" ");
  assert.match(names, /arroz/);
  assert.match(names, /habichuela/);
  assert.equal(meal.questions.length, 3);
});

import { rescaleMeal, formatScale } from "./meals";

test("rescaleMeal sets amounts from the first log, without compounding", () => {
  const meal = {
    items: [
      { name: "Cerveza", portion: "1 lata", calories: 150, proteinG: 1, carbsG: 13, fatG: 0, sodiumMg: 14, sugarG: 0 },
      { name: "Maní", portion: "1 puñado", calories: 170, proteinG: 7, carbsG: 5, fatG: 14, sodiumMg: 100, fiberG: 2.4 },
    ],
  };
  const three = rescaleMeal(meal, [3, 1]);
  assert.equal(three.items[0].calories, 450);
  assert.equal(three.items[0].portion, "3 × 1 lata");
  assert.equal(three.calories, 620);
  const half = rescaleMeal(three, [0.5, 0.5]);
  assert.equal(half.items[0].calories, 75);
  assert.equal(half.items[0].portion, "½ × 1 lata");
  assert.equal(half.items[1].fiberG, 1.2);
  assert.equal(half.calories, 160);
  const back = rescaleMeal(half, [1, 1]);
  assert.equal(back.items[0].portion, "1 lata");
  assert.equal(back.items[0].calories, 150);
  assert.equal(formatScale(1.5), "1½");
  assert.equal(formatScale(2), "2");
});
