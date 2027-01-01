import { json, requireUser } from "@/lib/http";
import type { MealType } from "@/lib/plan";
import { estimateFromPhoto, VisionGatewayError } from "@/lib/vision";
import { personLine } from "@/lib/goals";
import { loadGoals } from "@/lib/plan-docs";

export const maxDuration = 60;

const TYPES = new Set(["desayuno", "almuerzo", "merienda", "cena", "otro"]);

export async function POST(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const body = (await req.json().catch(() => null)) as {
    image?: string;
    mealType?: string;
    hint?: string;
  } | null;
  if (!body?.image || !body.image.startsWith("data:image/")) {
    return json({ error: "Falta la foto (data URL)" }, 400);
  }
  if (body.image.length > 1_800_000) {
    return json({ error: "La foto es demasiado pesada. Toma otra más cerca o comprímela." }, 413);
  }
  const mealType = (TYPES.has(body.mealType ?? "") ? body.mealType : "almuerzo") as MealType;
  try {
    const estimate = await estimateFromPhoto({
      imageDataUrl: body.image,
      mealType,
      hint: body.hint,
      person: personLine(await loadGoals(who.store, who.userId)),
    });
    return json({ estimate });
  } catch (err) {
    const fail = err instanceof VisionGatewayError ? err : new VisionGatewayError("No se pudo leer la foto con IA.");
    return json({ error: fail.message, usedAi: false }, fail.status);
  }
}
