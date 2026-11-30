import { generateText, Output } from "ai";
import { z } from "zod";
import { DEFAULT_QUESTIONS, mockDominicanEstimate, totalsFromItems } from "./meals";
import type { MealType } from "./plan";
import type { MealEstimate } from "./types";

const estimateSchema = z.object({
  description: z.string(),
  mealTypeGuess: z.enum(["desayuno", "almuerzo", "merienda", "cena", "otro"]),
  items: z
    .array(
      z.object({
        name: z.string().describe("Nombre del alimento en español, p. ej. arroz blanco, pollo guisado"),
        portion: z.string().describe("Porción estimada, p. ej. 1.5 tazas, 1 muslo"),
        calories: z.number(),
        proteinG: z.number(),
        carbsG: z.number(),
        fatG: z.number(),
        sodiumMg: z.number(),
      }),
    )
    .min(1)
    .max(12),
  assumptions: z.array(z.string()).max(6),
  questions: z
    .array(
      z.object({
        id: z.string(),
        prompt: z.string(),
        options: z.array(z.object({ id: z.string(), label: z.string() })).min(2).max(5),
      }),
    )
    .min(2)
    .max(3),
});

function hasGatewayAuth() {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);
}

export function visionModel(): string {
  return process.env.AI_MODEL || "openai/gpt-4.1-mini";
}

const INSTRUCTIONS = `Eres un nutricionista práctico para Genesis, un hombre de 40 años en República Dominicana (hipertenso, ~290 lb, meta 250 lb).
Estimas comidas a partir de una foto. Platos dominicanos son comunes: arroz, habichuelas, plátano (verde o maduro), pollo guisado, res guisada, pescado frito, mangú, los tres golpes, sancocho, locrio, moro, tostones, yuca, ensalada de aguacate, queso frito, salami, huevos, jugo de naranja, jugo de chinola, café.

Reglas:
- Estima ítems visibles y porciones realistas de casa/comedor, no de menú de dieta.
- Incluye sodio (mg). Salsas, cubitos, sofrito y quesos suben sodio.
- Si no estás seguro, asume un plato criollo típico y dilo en assumptions.
- Las preguntas de aclaración deben ser cortas, en español, con opciones de un toque (porción, aceite/fritura, salsa o bebida).
- No des consejo médico. Las calorías son aproximadas (±20–30%).
- Responde solo con el objeto estructurado.`;

export async function estimateFromPhoto(input: {
  imageDataUrl: string;
  mealType: MealType;
  hint?: string;
}): Promise<MealEstimate> {
  if (!hasGatewayAuth()) {
    return mockDominicanEstimate(input.mealType);
  }

  const mediaMatch = input.imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  const mediaType = mediaMatch?.[1] ?? "image/jpeg";
  const data = mediaMatch?.[2] ?? input.imageDataUrl;

  try {
    const { output } = await generateText({
      model: visionModel(),
      instructions: INSTRUCTIONS,
      output: Output.object({
        name: "MealEstimate",
        description: "Estimación nutricional de una foto de comida dominicana",
        schema: estimateSchema,
      }),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Tipo de comida declarado: ${input.mealType}. ${input.hint ? `Nota del usuario: ${input.hint}` : ""}
Identifica los alimentos, estima porciones y macros (kcal, proteína g, carbos g, grasa g, sodio mg) y propone 2-3 preguntas de aclaración.`,
            },
            { type: "file", mediaType, data },
          ],
        },
      ],
    });

    if (!output) return mockDominicanEstimate(input.mealType);
    const totals = totalsFromItems(output.items);
    return {
      mealType: input.mealType || output.mealTypeGuess,
      description: output.description,
      items: output.items,
      ...totals,
      questions: output.questions.length ? output.questions : DEFAULT_QUESTIONS,
      assumptions: output.assumptions,
      usedAi: true,
    };
  } catch (error) {
    console.error("vision estimate failed", error);
    const fallback = mockDominicanEstimate(input.mealType);
    fallback.assumptions = [
      "La estimación por IA falló; se usó un plato típico de demostración.",
      ...(fallback.assumptions ?? []),
    ];
    return fallback;
  }
}

export async function refineWithModel(
  estimate: MealEstimate,
  answers: Record<string, string>,
): Promise<MealEstimate> {
  if (!hasGatewayAuth() || !estimate.usedAi) {
    const { applyClarifications } = await import("./meals");
    return { ...applyClarifications(estimate, answers), usedAi: estimate.usedAi };
  }

  try {
    const { output } = await generateText({
      model: visionModel(),
      instructions: INSTRUCTIONS,
      output: Output.object({
        schema: estimateSchema.omit({ questions: true, mealTypeGuess: true }),
      }),
      prompt: `Ajusta esta estimación con las respuestas del usuario.
Estimación previa: ${JSON.stringify({
        description: estimate.description,
        items: estimate.items,
        assumptions: estimate.assumptions,
      })}
Respuestas: ${JSON.stringify(answers)}
Recalcula ítems y macros. Mantén nombres en español.`,
    });
    if (!output) {
      const { applyClarifications } = await import("./meals");
      return applyClarifications(estimate, answers);
    }
    const totals = totalsFromItems(output.items);
    return {
      ...estimate,
      description: output.description,
      items: output.items,
      ...totals,
      assumptions: output.assumptions,
      questions: estimate.questions,
      usedAi: true,
    };
  } catch (error) {
    console.error("vision refine failed", error);
    const { applyClarifications } = await import("./meals");
    return applyClarifications(estimate, answers);
  }
}
