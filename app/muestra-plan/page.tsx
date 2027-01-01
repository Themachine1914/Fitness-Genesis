import { HoyTocaCard } from "@/components/dashboard-view";
import { PlanView } from "@/components/plan-view";
import { Shell } from "@/components/shell";
import { SubNav, PLAN_LINKS } from "@/components/sub-nav";
import { suggestFoodTargets } from "@/lib/food-targets";
import { hoyToca } from "@/lib/gamification";
import { sanitizeProfile } from "@/lib/profile";
import { baseRoutine } from "@/lib/routine";

/** Design preview with sample data (no login, no database). Removed before production. */
export default function MuestraPlan() {
  const profile = {
    ...sanitizeProfile({
      place: "gym",
      equipment: ["maquinas", "mancuernas", "banco", "caminadora"],
      days: [1, 2, 3, 5, 6],
      minutesPerSession: 60,
      timeOfDay: "5:30 a 7:30 de la mañana",
      likes: ["pesas", "caminar", "basket"],
      limits: "Presión alta con medicación",
      heightCm: 180,
      foodsNo: "cerdo, mariscos",
    }),
    updatedAt: "2027-01-01T18:00:00.000Z",
  };
  const routine = { ...baseRoutine(profile), updatedAt: "2027-01-01T18:00:00.000Z" };
  const logs = [
    { date: "2026-12-05", weightLb: 291, updatedAt: "" },
    { date: "2026-12-19", weightLb: 288.4, activeCalories: 610, updatedAt: "" },
    { date: "2026-12-28", activeCalories: 540, updatedAt: "" },
    { date: "2026-12-30", weightLb: 286.6, activeCalories: 480, updatedAt: "" },
  ];
  const suggestion = suggestFoodTargets({ today: "2027-01-01", logs, heightCm: 180 });
  return (
    <Shell>
      <p className="mb-4 rounded-2xl border border-dashed border-[var(--rim-strong)] p-3 text-sm">
        Muestra del diseño con datos de ejemplo. Los botones no guardan nada aquí.
      </p>
      <div className="mb-8">
        <HoyTocaCard
          plan={hoyToca("2027-01-04", routine)}
          protein={96}
          proteinTarget={190}
          proteinLeft={94}
          kcal={1180}
          calorieTarget={2250}
          kcalLeft={1070}
          plannedKcal={2210}
          suggestions={[]}
          chosenStyle={null}
        />
      </div>
      <SubNav items={PLAN_LINKS} />
      <PlanView demo={{ profile, routine, targets: { suggestion, current: { calorieTarget: 2200, proteinTargetG: 180 } } }} />
    </Shell>
  );
}
