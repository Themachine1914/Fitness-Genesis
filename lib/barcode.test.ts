import assert from "node:assert/strict";
import { test } from "node:test";
import { fromOpenFoodFacts, itemFromScan, normalizeBarcode, sanitizeScannedFood } from "./barcode";
import { fiberSugar } from "./meals";

test("normalizeBarcode checks the check digit", () => {
  assert.equal(normalizeBarcode("3017624010701"), "3017624010701");
  assert.equal(normalizeBarcode("3017 6240 1070 1"), "3017624010701");
  assert.equal(normalizeBarcode("3017624010702"), null);
  assert.equal(normalizeBarcode("036000291452"), "036000291452"); // UPC-A
  assert.equal(normalizeBarcode("96385074"), "96385074"); // EAN-8
  assert.equal(normalizeBarcode("12345"), null);
});

const off = {
  status: 1,
  product: {
    product_name: "Avena en hojuelas",
    brands: "Quaker, PepsiCo",
    serving_size: "1/2 taza (40 g)",
    serving_quantity: 40,
    nutriments: {
      "energy-kcal_100g": 375,
      proteins_100g: 12.5,
      carbohydrates_100g: 67.5,
      fat_100g: 7,
      sodium_100g: 0.005,
      fiber_100g: 10,
      sugars_100g: 1.2,
    },
  },
};

test("fromOpenFoodFacts builds serving from per-100 g", () => {
  const f = fromOpenFoodFacts("036000291452", off)!;
  assert.equal(f.name, "Avena en hojuelas");
  assert.equal(f.brand, "Quaker");
  assert.equal(f.perServing!.kcal, 150);
  assert.equal(f.perServing!.fiberG, 4);
  assert.equal(f.per100g!.sodiumMg, 5);
  assert.equal(f.source, "off");
  assert.equal(fromOpenFoodFacts("x", { status: 0 }), null);
  assert.equal(fromOpenFoodFacts("x", { status: 1, product: { product_name: "Sin datos", nutriments: {} } }), null);
});

test("salt and kJ fallbacks", () => {
  const f = fromOpenFoodFacts("x", { status: 1, product: { nutriments: { energy_100g: 418.4, salt_100g: 1 } } })!;
  assert.equal(f.per100g!.kcal, 100);
  assert.equal(f.per100g!.sodiumMg, 400);
});

test("itemFromScan by servings and by grams", () => {
  const f = fromOpenFoodFacts("036000291452", off)!;
  const two = itemFromScan(f, { kind: "servings", count: 2 })!;
  assert.equal(two.calories, 300);
  assert.match(two.portion, /2 porciones de 1\/2 taza/);
  const g = itemFromScan(f, { kind: "grams", grams: 60 })!;
  assert.equal(g.calories, 225);
  assert.equal(g.portion, "60 g");
  assert.deepEqual(fiberSugar([two, g]), { fiberG: 14, sugarG: 1.7 });
});

test("sanitizeScannedFood rejects empty or bad codes", () => {
  assert.equal(sanitizeScannedFood({ barcode: "123", perServing: { kcal: 100 } }), null);
  assert.equal(sanitizeScannedFood({ barcode: "036000291452", perServing: {} }), null);
  const ok = sanitizeScannedFood({ barcode: "036000291452", name: " Galletas ", perServing: { kcal: 120, proteinG: 2 }, source: "x" })!;
  assert.equal(ok.name, "Galletas");
  assert.equal(ok.source, "manual");
  assert.equal(ok.perServing!.fiberG, null);
});
