import { test } from "node:test";
import assert from "node:assert/strict";
import { itemsFromGateway, toMealEstimate } from "./vision";

test("gateway schema maps kcal/protein_g onto FoodItem", () => {
  const items = itemsFromGateway([
    {
      name: "Arroz blanco",
      portion: "1.5 tazas",
      kcal: 310,
      protein_g: 6,
      carbs_g: 68,
      fat_g: 0.5,
      sodium_mg: 8,
    },
    {
      name: "Pollo guisado",
      portion: "1 muslo",
      kcal: 280,
      protein_g: 28,
      carbs_g: 4,
      fat_g: 16,
      sodium_mg: 540,
    },
  ]);
  assert.equal(items[0].calories, 310);
  assert.equal(items[1].proteinG, 28);
  const meal = toMealEstimate(
    {
      dish_name: "Arroz con pollo",
      items: [
        {
          name: "Arroz blanco",
          portion: "1.5 tazas",
          kcal: 310,
          protein_g: 6,
          carbs_g: 68,
          fat_g: 0.5,
          sodium_mg: 8,
        },
        {
          name: "Pollo guisado",
          portion: "1 muslo",
          kcal: 280,
          protein_g: 28,
          carbs_g: 4,
          fat_g: 16,
          sodium_mg: 1540,
        },
      ],
      totals: { kcal: 590, protein_g: 34, carbs_g: 72, fat_g: 16.5, sodium_mg: 1548 },
      confidence: 0.72,
      notes: ["Muslo con piel"],
      mealTypeGuess: "almuerzo",
      questions: [
        {
          id: "portion",
          prompt: "¿Porción?",
          options: [
            { id: "s", label: "Chica" },
            { id: "n", label: "Normal" },
          ],
        },
        {
          id: "oil",
          prompt: "¿Aceite?",
          options: [
            { id: "none", label: "Poco" },
            { id: "fried", label: "Frito" },
          ],
        },
      ],
    },
    "almuerzo",
  );
  assert.equal(meal.usedAi, true);
  assert.equal(meal.description, "Arroz con pollo");
  assert.equal(meal.confidence, 0.72);
  assert.equal(meal.calories, 590);
  assert.ok(meal.assumptions.some((n) => /sodio/i.test(n)));
});
