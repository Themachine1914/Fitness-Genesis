import { json, requireUser } from "@/lib/http";
import { applyClarifications } from "@/lib/meals";
import type { MealEstimate } from "@/lib/types";
import { refineWithModel } from "@/lib/vision";

export const maxDuration = 60;

export async function POST(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as {
    estimate?: MealEstimate;
    answers?: Record<string, string>;
  } | null;
  if (!body?.estimate) return json({ error: "Falta la estimación" }, 400);
  const answers = body.answers ?? {};
  const refined = body.estimate.usedAi
    ? await refineWithModel(body.estimate, answers)
    : applyClarifications(body.estimate, answers);
  return json({ estimate: refined, answers });
}
