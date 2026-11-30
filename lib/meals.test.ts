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
