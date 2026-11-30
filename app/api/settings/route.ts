import { sanitizeSplit } from "@/lib/day-plans";
import { json, requireUser } from "@/lib/http";
import { isSportId } from "@/lib/sports";
import { getStore } from "@/lib/store";
import type { MealSplitPct } from "@/lib/plan";

export async function GET() {
  const denied = await requireUser();
  if (denied) return denied;
  return json({ settings: await getStore().getSettings() });
}

export async function PUT(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as {
    sportFocus?: string;
    weeklySessionTarget?: number;
    calorieTarget?: number;
    proteinTargetG?: number;
    mealSplit?: Partial<MealSplitPct>;
  } | null;
  if (!body) return json({ error: "JSON inválido" }, 400);
  if (body.sportFocus != null && !isSportId(body.sportFocus)) {
    return json({ error: "Deporte no válido" }, 400);
  }
  const settings = await getStore().updateSettings({
    sportFocus: body.sportFocus && isSportId(body.sportFocus) ? body.sportFocus : undefined,
    weeklySessionTarget: body.weeklySessionTarget,
    calorieTarget: body.calorieTarget,
    proteinTargetG: body.proteinTargetG,
    mealSplit: body.mealSplit ? sanitizeSplit(body.mealSplit) : undefined,
  });
  return json({ settings });
}
