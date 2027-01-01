import { test } from "node:test";
import assert from "node:assert/strict";
import { countChoices, formatCount, formatMeasure, sanitizeLadleCups, seenInUserMeasure, withPortions } from "./portions";
import type { MealEstimate } from "./types";

const plate: MealEstimate = {
  mealType: "almuerzo",
  description: "Arroz, habichuelas y pollo guisado",
  items: [
    // The AI's numbers are for what it saw: 2 standard ladles (¾ taza each) of rice.
    { name: "Arroz blanco", portion: "2 cucharones", calories: 400, proteinG: 8, carbsG: 88, fatG: 1, sodiumMg: 10, measure: "cucharón", measureCount: 2 },
    { name: "Habichuelas guisadas", portion: "1 cucharón", calories: 180, proteinG: 10, carbsG: 30, fatG: 3, sodiumMg: 420, measure: "cucharón", measureCount: 1 },
    { name: "Pollo guisado", portion: "1 pieza", calories: 250, proteinG: 30, carbsG: 2, fatG: 13, sodiumMg: 500, measure: "pieza", measureCount: 1 },
    { name: "Ensalada", portion: "al lado", calories: 30, proteinG: 1, carbsG: 6, fatG: 0, sodiumMg: 20 },
  ],
  calories: 860,
  proteinG: 49,
  carbsG: 126,
  fatG: 17,
  sodiumMg: 950,
  questions: [],
  assumptions: [],
  usedAi: true,
};

test("untouched plate keeps the AI's numbers and shows home measures", () => {
  const out = withPortions(plate, {});
  assert.equal(out.calories, 860);
  assert.equal(out.items[0].portion, "2 cucharones");
  assert.equal(out.items[2].portion, "1 pieza");
  assert.equal(out.items[3].portion, "al lado");
});

test("tapping a count recalculates that item and the totals locally", () => {
  const out = withPortions(plate, { 0: 3, 2: 1.5 });
  assert.equal(out.items[0].calories, 600);
  assert.equal(out.items[0].portion, "3 cucharones");
  assert.equal(out.items[2].calories, 375);
  assert.equal(out.items[2].proteinG, 45);
  assert.equal(out.items[2].portion, "1½ piezas");
  assert.equal(out.calories, 600 + 180 + 375 + 30);
});

test("his ladle: a 1-cup ladle holds more than the standard ¾ cup", () => {
  // What the AI saw (2 standard ladles = 1½ cups) is 1½ of his ladles.
  assert.equal(seenInUserMeasure(plate.items[0], 1), 1.5);
  // Untouched, the calories stay what the photo showed.
  assert.equal(withPortions(plate, {}, 1).items[0].calories, 400);
  assert.equal(withPortions(plate, {}, 1).items[0].portion, "1½ cucharones");
  // He says 2 of HIS ladles = 2 cups = 2⅔ standard ladles.
  const out = withPortions(plate, { 0: 2 }, 1);
  assert.equal(out.items[0].calories, 533);
  // Pieces are not affected by the ladle size.
  assert.equal(withPortions(plate, { 2: 1 }, 1).items[2].calories, 250);
});

test("after the taps, measureCount stays in the AI's units for a later AI pass", () => {
  const out = withPortions(plate, { 0: 2 }, 1);
  assert.ok(Math.abs((out.items[0].measureCount ?? 0) - 2.6667) < 0.001);
});

test("chips include what the AI saw", () => {
  assert.deepEqual(countChoices(1), [0.5, 1, 1.5, 2, 3]);
  assert.deepEqual(countChoices(4), [0.5, 1, 1.5, 2, 3, 4]);
  assert.deepEqual(countChoices(2.25), [0.5, 1, 1.5, 2, 2.25, 3]);
});

test("formatting and ladle limits", () => {
  assert.equal(formatCount(0.5), "½");
  assert.equal(formatCount(1.5), "1½");
  assert.equal(formatCount(0.75), "¾");
  assert.equal(formatMeasure(1, "taza"), "1 taza");
  assert.equal(formatMeasure(2, "unidad"), "2 unidades");
  assert.equal(sanitizeLadleCups(1), 1);
  assert.equal(sanitizeLadleCups(0), undefined);
  assert.equal(sanitizeLadleCups("abc"), undefined);
});
