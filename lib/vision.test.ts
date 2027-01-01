import { test } from "node:test";
import assert from "node:assert/strict";
import { hasGatewayAuth, itemsFromGateway, toMealEstimate } from "./vision";

test("Vercel deployments count as gateway-authenticated via OIDC header", () => {
  const prevVercel = process.env.VERCEL;
  const prevKey = process.env.AI_GATEWAY_API_KEY;
  const prevOidc = process.env.VERCEL_OIDC_TOKEN;
  delete process.env.AI_GATEWAY_API_KEY;
  delete process.env.VERCEL_OIDC_TOKEN;
  process.env.VERCEL = "1";
  assert.equal(hasGatewayAuth(), true);
  delete process.env.VERCEL;
  assert.equal(hasGatewayAuth(), false);
  if (prevVercel != null) process.env.VERCEL = prevVercel;
  if (prevKey != null) process.env.AI_GATEWAY_API_KEY = prevKey;
  if (prevOidc != null) process.env.VERCEL_OIDC_TOKEN = prevOidc;
});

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
      measure: "unidad",
      measure_count: 2,
    },
    {
      name: "Pollo guisado",
      portion: "1 muslo",
      kcal: 280,
      protein_g: 28,
      carbs_g: 4,
      fat_g: 16,
      sodium_mg: 540,
      measure: null,
      measure_count: null,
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
          measure: null,
          measure_count: null,
        },
        {
          name: "Pollo guisado",
          portion: "1 muslo",
          kcal: 280,
          protein_g: 28,
          carbs_g: 4,
          fat_g: 16,
          sodium_mg: 1540,
          measure: null,
          measure_count: null,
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
