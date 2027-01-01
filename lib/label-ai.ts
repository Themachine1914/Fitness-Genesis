import { APICallError, generateText, Output } from "ai";
import { z } from "zod";
import { sanitizeScannedFood, type ScannedFood } from "./barcode";
import { gatewayOptions, hasGatewayAuth, visionModel } from "./vision";

const nutrition = z.object({
  kcal: z.number(),
  protein_g: z.number(),
  carbs_g: z.number(),
  fat_g: z.number(),
  sodium_mg: z.number().describe("Sodio en mg. Si la etiqueta da sal, sodio = sal ÷ 2.5"),
  fiber_g: z.number().nullable(),
  sugar_g: z.number().nullable().describe("Azúcares totales en g"),
});

const labelSchema = z.object({
  readable: z.boolean().describe("false si la foto no muestra una tabla de nutrición legible"),
  name: z.string().describe("Nombre del producto en español, como aparece en el empaque si se ve"),
  brand: z.string().describe("Marca, vacío si no se ve"),
  serving_label: z.string().describe("Porción tal como la escribe la etiqueta, p. ej. '1 taza (30 g)'"),
  serving_g: z.number().nullable().describe("Gramos (o ml) de una porción; null si no lo dice"),
  per_serving: nutrition.nullable().describe("Valores por porción, si la etiqueta los da"),
  per_100g: nutrition.nullable().describe("Valores por 100 g o 100 ml, si la etiqueta los da"),
});

export class LabelAiError extends Error {
  status: number;
  constructor(message: string, status = 503) {
    super(message);
    this.status = status;
  }
}

const SYSTEM = `Lees tablas de información nutricional de productos (en español o inglés, también etiquetas de República Dominicana).
Copia los números tal cual están impresos. No estimes ni inventes: si un valor no aparece, usa null (fibra, azúcar) o 0 solo si la etiqueta dice 0.
Si la etiqueta da kJ y no kcal, convierte (kcal = kJ ÷ 4.184).
Responde solo con el objeto estructurado.`;

const conv = (n: z.infer<typeof nutrition> | null) =>
  n
    ? {
        kcal: n.kcal,
        proteinG: n.protein_g,
        carbsG: n.carbs_g,
        fatG: n.fat_g,
        sodiumMg: n.sodium_mg,
        fiberG: n.fiber_g,
        sugarG: n.sugar_g,
      }
    : null;

export async function readLabel(barcode: string, image: string): Promise<ScannedFood> {
  if (!hasGatewayAuth()) throw new LabelAiError("La IA no está conectada aquí (falta autenticación del AI Gateway).");
  const m = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  try {
    const { output } = await generateText({
      model: visionModel(),
      instructions: SYSTEM,
      providerOptions: gatewayOptions("etiqueta"),
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Lee la tabla de nutrición de esta foto." },
            { type: "file", mediaType: m?.[1] ?? "image/jpeg", data: m?.[2] ?? image },
          ],
        },
      ],
      output: Output.object({ schema: labelSchema }),
    });
    if (!output.readable) throw new LabelAiError("No se lee la tabla. Toma la foto más cerca, de frente y con luz.", 422);
    const food = sanitizeScannedFood({
      barcode,
      name: output.name,
      brand: output.brand,
      servingLabel: output.serving_label,
      servingG: output.serving_g,
      perServing: conv(output.per_serving),
      per100g: conv(output.per_100g),
      source: "etiqueta",
    });
    if (!food) throw new LabelAiError("La foto no trae números de calorías ni macros. Prueba con la tabla completa.", 422);
    return food;
  } catch (err) {
    if (err instanceof LabelAiError) throw err;
    const status = err instanceof APICallError ? err.statusCode : (err as { statusCode?: number } | null)?.statusCode;
    if (status === 429) throw new LabelAiError("La IA está ocupada. Intenta en un minuto.", 429);
    if (status === 402) throw new LabelAiError("Se acabaron los créditos del AI Gateway en Vercel.", 402);
    throw new LabelAiError("No pude leer la etiqueta ahora. Intenta de nuevo.");
  }
}
