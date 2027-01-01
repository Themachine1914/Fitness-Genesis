import { json, requireUser } from "@/lib/http";
import { applyClarifications } from "@/lib/meals";
import type { MealEstimate } from "@/lib/types";
import { refineWithModel, VisionGatewayError } from "@/lib/vision";

export const maxDuration = 60;

export async function POST(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const body = (await req.json().catch(() => null)) as {
    estimate?: MealEstimate;
    answers?: Record<string, string>;
    hint?: string;
  } | null;
  if (!body?.estimate) return json({ error: "Falta la estimación" }, 400);
  const answers = body.answers ?? {};
  try {
    const refined = body.estimate.usedAi
      ? await refineWithModel(body.estimate, answers, body.hint)
      : applyClarifications(body.estimate, answers);
    return json({ estimate: refined, answers });
  } catch (err) {
    const fail = err instanceof VisionGatewayError ? err : new VisionGatewayError("No se pudo ajustar la estimación.");
    return json({ error: fail.message, usedAi: false }, fail.status);
  }
}
