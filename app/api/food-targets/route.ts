import { addDays, todayDate } from "@/lib/dates";
import { suggestFoodTargets } from "@/lib/food-targets";
import { json, requireUser } from "@/lib/http";
import { loadProfile } from "@/lib/plan-docs";
import { getStore } from "@/lib/store";

export async function GET() {
  const denied = await requireUser();
  if (denied) return denied;
  const store = getStore();
  const today = todayDate();
  const [profile, logs, settings] = await Promise.all([
    loadProfile(store),
    store.listLogs(addDays(today, -60), today),
    store.getSettings(),
  ]);
  return json({
    suggestion: suggestFoodTargets({ today, logs, heightCm: profile.heightCm }),
    current: { calorieTarget: settings.calorieTarget, proteinTargetG: settings.proteinTargetG },
  });
}
