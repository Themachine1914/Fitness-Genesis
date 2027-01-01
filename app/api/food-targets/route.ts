import { addDays, todayDate } from "@/lib/dates";
import { suggestFoodTargets } from "@/lib/food-targets";
import { json, requireUser } from "@/lib/http";
import { goalsFromProfile, loadProfile } from "@/lib/plan-docs";

export async function GET() {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const store = who.store;
  const today = todayDate();
  const [profile, logs, settings] = await Promise.all([
    loadProfile(store),
    store.listLogs(addDays(today, -60), today),
    store.getSettings(),
  ]);
  return json({
    suggestion: suggestFoodTargets({ today, logs, heightCm: profile.heightCm, goals: goalsFromProfile(who.userId, profile) }),
    current: { calorieTarget: settings.calorieTarget, proteinTargetG: settings.proteinTargetG },
  });
}
