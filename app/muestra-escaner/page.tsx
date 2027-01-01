"use client";

import { BarcodeFlow } from "@/components/barcode-flow";
import { Shell } from "@/components/shell";
import { fromOpenFoodFacts } from "@/lib/barcode";

const food = fromOpenFoodFacts("036000291452", {
  status: 1,
  product: {
    product_name: "Avena en hojuelas",
    brands: "Quaker",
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
})!;

/** Design preview with sample data (no login). Removed before production. */
export default function MuestraEscaner() {
  return (
    <Shell>
      <div className="space-y-6">
        <BarcodeFlow mealType="desayuno" date="2027-01-01" onSaved={() => undefined} />
        <BarcodeFlow mealType="desayuno" date="2027-01-01" onSaved={() => undefined} demoFood={food} />
      </div>
    </Shell>
  );
}
