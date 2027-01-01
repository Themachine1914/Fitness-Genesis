import { APICallError, generateText, Output } from "ai";
import { z } from "zod";
import { DEFAULT_QUESTIONS, totalsFromItems } from "./meals";
import { HOME_MEASURES } from "./portions";
import { PLAN, type MealType } from "./plan";
import type { FoodItem, MealEstimate } from "./types";

const itemSchema = z.object({
  name: z.string().describe("Nombre del alimento en español, p. ej. arroz blanco, pollo guisado, mangú de guineo verde"),
  portion: z.string().describe("Porción estimada, p. ej. 1.5 tazas, 1 muslo, 2 guineos"),
  kcal: z.number().describe("Calorías de esa porción"),
  protein_g: z.number(),
  carbs_g: z.number(),
  fat_g: z.number(),
  sodium_mg: z.number().describe("Sodio en mg; salsas, cubitos y quesos suben mucho"),
  fiber_g: z.number().nullable().optional().describe("Fibra en g de esa porción; null si no puedes estimarla"),
  sugar_g: z.number().nullable().optional().describe("Azúcar en g de esa porción (jugos, maduro, refrescos suben); null si no puedes estimarla"),
  measure: z
    .enum(HOME_MEASURES)
    .nullable()
    .describe("Medida casera en que se sirve: cucharón (¾ taza, el de servir arroz), cuchara, cucharadita, taza, vaso, pieza, unidad, rebanada, puñado. null si no aplica"),
  measure_count: z
    .number()
    .nullable()
    .describe("Cuántas de esa medida ves en la foto, en cuartos (0.5, 1, 1.5, 2…). kcal y macros son para esa cantidad"),
});

const estimateSchema = z.object({
  dish_name: z.string().describe("Nombre corto del plato, en español"),
  items: z.array(itemSchema).min(1).max(12),
  totals: z.object({
    kcal: z.number(),
    protein_g: z.number(),
    carbs_g: z.number(),
    fat_g: z.number(),
    sodium_mg: z.number(),
  }),
  confidence: z.number().min(0).max(1).describe("0–1, qué tan seguro estás de lo que ves"),
  notes: z
    .array(z.string())
    .max(8)
    .describe("Supuestos, sodio alto, y si distinguiste guineo verde vs plátano"),
  mealTypeGuess: z.enum(["desayuno", "almuerzo", "merienda", "cena", "otro"]),
  questions: z
    .array(
      z.object({
        id: z.string(),
        prompt: z.string(),
        options: z.array(z.object({ id: z.string(), label: z.string() })).min(2).max(5),
      }),
    )
    .min(1)
    .max(3),
});

const refineSchema = estimateSchema.omit({ questions: true, mealTypeGuess: true });

export class VisionGatewayError extends Error {
  status: number;
  constructor(message: string, status = 503) {
    super(message);
    this.name = "VisionGatewayError";
    this.status = status;
  }
}

export function hasGatewayAuth() {
  // Deployed functions get OIDC on x-vercel-oidc-token (not VERCEL_OIDC_TOKEN).
  // The AI SDK reads that header; env is only for local keys / vercel env pull.
  return Boolean(
    process.env.AI_GATEWAY_API_KEY ||
      process.env.VERCEL_OIDC_TOKEN ||
      process.env.VERCEL === "1",
  );
}

/** Strong vision model via AI Gateway. Override with AI_MODEL. */
export function visionModel(): string {
  return process.env.AI_MODEL || "openai/gpt-5.4";
}

const FALLBACK_MODELS = ["google/gemini-3.5-flash", "anthropic/claude-sonnet-4.6"] as const;

const INSTRUCTIONS = `Eres un nutricionista práctico en República Dominicana. La persona se describe en el mensaje.
Estimas comidas a partir de una foto. Platos dominicanos son comunes: arroz, habichuelas, plátano (verde o maduro), guineo verde, pollo guisado, res guisada, pescado frito, mangú, los tres golpes, sancocho, locrio, moro, tostones, yuca, ensalada de aguacate, queso frito, salami, huevos, jugo de naranja, jugo de chinola, café.

Reglas:
- Identifica lo que se VE. No inventes un plato típico si la foto muestra otra cosa.
- Distingue guineo verde (hervido / mangú, almidón, poco dulce) de plátano maduro (amarillo, frito, más azúcar) y de plátano verde frito (tostones).
- Porciones realistas de casa/comedor dominicano, no de menú de dieta hospitalaria. Alguien que está bajando de peso desde un peso alto suele servirse platos grandes.
- Incluye sodio (mg). Sofrito, cubitos, salsas, queso frito, salami y habichuelas guisadas suben sodio. Si el total supera ~${PLAN.sodiumTargetMg} mg, dilo en notes (hipertensión).
- Si el usuario manda una pista o corrección (p. ej. "son 2 guineos verdes"), PRIORÍZALA sobre lo que parece la foto.
- Para cada alimento di en qué medida casera se sirve y cuántas ves: arroz, habichuelas, moro, guisos y víveres en cucharones (1 cucharón = ¾ taza, el de servir arroz); carnes en piezas; tostones, huevos, guineos y frutas en unidades; pan y queso en rebanadas; aceite y salsas en cucharas; jugos y bebidas en vasos. kcal y macros son para la cantidad que ves.
- La persona confirma las cantidades con botones, así que NO preguntes por porciones ni tamaños. Pregunta solo lo que la foto no deja ver: aceite o fritura, salsa, bebida, tipo de plátano. Cortas, en español, con opciones de un toque.
- No des consejo médico. Las calorías son aproximadas (±20–30%).
- Responde solo con el objeto estructurado.`;

export function gatewayOptions(tag = "foto-comida") {
  return {
    gateway: {
      models: [...FALLBACK_MODELS],
      tags: ["bitacora", tag],
    },
  };
}

function parseImage(dataUrl: string): { mediaType: string; data: string } {
  const mediaMatch = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  return {
    mediaType: mediaMatch?.[1] ?? "image/jpeg",
    data: mediaMatch?.[2] ?? dataUrl,
  };
}

export function itemsFromGateway(
  items: z.infer<typeof itemSchema>[],
): FoodItem[] {
  return items.map((item) => ({
    name: item.name,
    portion: item.portion,
    calories: item.kcal,
    proteinG: item.protein_g,
    carbsG: item.carbs_g,
    fatG: item.fat_g,
    sodiumMg: item.sodium_mg,
    fiberG: item.fiber_g ?? undefined,
    sugarG: item.sugar_g ?? undefined,
    measure: item.measure ?? undefined,
    measureCount: item.measure_count != null && item.measure_count > 0 ? item.measure_count : undefined,
  }));
}

export function toMealEstimate(
  output: z.infer<typeof estimateSchema> | z.infer<typeof refineSchema>,
  mealType: MealType,
  questions: MealEstimate["questions"] = DEFAULT_QUESTIONS,
): MealEstimate {
  const items = itemsFromGateway(output.items);
  const totals = totalsFromItems(items);
  const notes = [...output.notes];
  if (totals.sodiumMg >= PLAN.sodiumTargetMg && !notes.some((n) => /sodio/i.test(n))) {
    notes.push(
      `Sodio estimado ${totals.sodiumMg} mg (meta ${PLAN.sodiumTargetMg} mg por hipertensión).`,
    );
  }
  return {
    mealType,
    description: output.dish_name,
    items,
    ...totals,
    questions: "questions" in output && output.questions.length ? output.questions : questions,
    assumptions: notes,
    usedAi: true,
    confidence: output.confidence,
    notes,
  };
}

function explainGatewayError(error: unknown): VisionGatewayError {
  if (error instanceof VisionGatewayError) return error;
  const status =
    error instanceof APICallError
      ? error.statusCode
      : typeof error === "object" && error && "statusCode" in error
        ? Number((error as { statusCode?: number }).statusCode)
        : undefined;
  const raw = error instanceof Error ? error.message : String(error);
  if (status === 401 || /unauthoriz|oidc|api key|authentication/i.test(raw)) {
    return new VisionGatewayError(
      "El AI Gateway no autenticó. En Vercel usa OIDC del deploy; en local, AI_GATEWAY_API_KEY.",
      401,
    );
  }
  if (status === 402 || /insufficient_funds|quota_for_entity|credits/i.test(raw)) {
    return new VisionGatewayError(
      "Sin créditos o presupuesto en AI Gateway. Recarga créditos en el dashboard de Vercel.",
      402,
    );
  }
  if (status === 403 || /customer_verification/i.test(raw)) {
    return new VisionGatewayError(
      "Vercel pide un método de pago para activar créditos gratis de AI Gateway.",
      403,
    );
  }
  if (status === 429) {
    return new VisionGatewayError("Demasiadas lecturas seguidas. Espera un momento e intenta de nuevo.", 429);
  }
  return new VisionGatewayError(
    `No se pudo leer la foto con IA (${status ?? "error"}). Intenta otra toma más cerca o más luz.`,
    status && status >= 400 && status < 600 ? status : 503,
  );
}

export async function estimateFromPhoto(input: {
  imageDataUrl: string;
  mealType: MealType;
  hint?: string;
  /** One line about who is eating (from their goals). */
  person?: string;
}): Promise<MealEstimate> {
  if (!hasGatewayAuth()) {
    throw new VisionGatewayError(
      "Falta autenticación de AI Gateway (OIDC en Vercel o AI_GATEWAY_API_KEY).",
      503,
    );
  }

  const { mediaType, data } = parseImage(input.imageDataUrl);
  const hint = input.hint?.trim();

  try {
    const { output } = await generateText({
      model: visionModel(),
      instructions: INSTRUCTIONS,
      providerOptions: gatewayOptions(),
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
              text: `${input.person ? `Persona: ${input.person}.\n` : ""}Tipo de comida declarado: ${input.mealType}.
${hint ? `Pista/corrección del usuario (prioridad): ${hint}` : "Sin pista extra."}
Identifica el plato, lista ítems con porción, medida casera y cuántas ves, kcal, proteína g, carbos g, grasa g y sodio mg. Incluye confidence 0–1 y notes. Propón 1–3 preguntas de aclaración que no sean de porción.`,
            },
            { type: "file", mediaType, data },
          ],
        },
      ],
    });

    if (!output) {
      throw new VisionGatewayError("El modelo no devolvió una estimación estructurada.");
    }
    return toMealEstimate(output, input.mealType || output.mealTypeGuess);
  } catch (error) {
    console.error("vision estimate failed", error);
    throw explainGatewayError(error);
  }
}

export async function refineWithModel(
  estimate: MealEstimate,
  answers: Record<string, string>,
  hint?: string,
): Promise<MealEstimate> {
  if (!hasGatewayAuth() || !estimate.usedAi) {
    const { applyClarifications } = await import("./meals");
    return { ...applyClarifications(estimate, answers), usedAi: estimate.usedAi };
  }

  try {
    const { output } = await generateText({
      model: visionModel(),
      instructions: INSTRUCTIONS,
      providerOptions: gatewayOptions(),
      output: Output.object({
        schema: refineSchema,
      }),
      prompt: `Ajusta esta estimación con las respuestas del usuario${hint ? ` y esta pista: ${hint}` : ""}.
Estimación previa: ${JSON.stringify({
        dish_name: estimate.description,
        items: estimate.items,
        notes: estimate.notes ?? estimate.assumptions,
        confidence: estimate.confidence,
      })}
Respuestas: ${JSON.stringify(answers)}
Las cantidades de cada ítem ya las confirmó la persona: NO las cambies (mantén measure y measure_count). Ajusta solo por las respuestas y la pista (aceite, salsa, bebida, tipo de plátano) y recalcula macros. Mantén nombres en español. Distingue guineo verde vs plátano.`,
    });
    if (!output) {
      const { applyClarifications } = await import("./meals");
      const local = applyClarifications(estimate, answers);
      return {
        ...local,
        usedAi: true,
        assumptions: [
          "Ajuste local: la IA no devolvió recálculo.",
          ...local.assumptions,
        ],
      };
    }
    return toMealEstimate(output, estimate.mealType, estimate.questions);
  } catch (error) {
    console.error("vision refine failed", error);
    throw explainGatewayError(error);
  }
}
