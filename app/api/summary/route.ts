import { PLAN } from "@/lib/plan";
import { addDays, isValidDate, todayDate } from "@/lib/dates";
import { json, requireIngest } from "@/lib/http";
import { sportDef } from "@/lib/sports";
import { getStore } from "@/lib/store";
import { bpFlag, dayNutrition, mealTotals } from "@/lib/stats";

export async function GET(req: Request) {
  const denied = requireIngest(req);
  if (denied) return denied;

  const url = new URL(req.url);
  const days = Math.min(90, Math.max(1, Number(url.searchParams.get("days") || 7)));
  const toParam = url.searchParams.get("to");
  const to = isValidDate(toParam ?? undefined) ? toParam! : todayDate();
  const from = addDays(to, -(days - 1));

  const store = getStore();
  const [logs, workouts, meals, settings] = await Promise.all([
    store.listLogs(from, to),
    store.listWorkouts(from, to),
    store.listMeals(from, to),
    store.getSettings(),
  ]);

  const mealsByDate = new Map<string, typeof meals>();
  for (const m of meals) {
    const list = mealsByDate.get(m.date) ?? [];
    list.push(m);
    mealsByDate.set(m.date, list);
  }

  const daysOut = logs.map((log) => {
    const dayMeals = mealsByDate.get(log.date) ?? [];
    const nutrition = dayNutrition(log, dayMeals);
    return {
      date: log.date,
      weightLb: log.weightLb ?? null,
      waistIn: log.waistIn ?? null,
      bloodPressure:
        log.bpSystolic != null && log.bpDiastolic != null
          ? {
              systolic: log.bpSystolic,
              diastolic: log.bpDiastolic,
              pulse: log.pulse ?? null,
              flag: bpFlag(log.bpSystolic, log.bpDiastolic),
            }
          : null,
      sleepHours: log.sleepHours ?? null,
      steps: log.steps ?? null,
      activeCalories: log.activeCalories ?? null,
      restingHr: log.restingHr ?? null,
      alcoholDrinks: log.alcoholDrinks ?? null,
      mood: log.mood ?? null,
      stress: log.stress ?? null,
      notes: log.notes ?? null,
      nutrition,
      meals: dayMeals.map((m) => ({
        id: m.id,
        mealType: m.mealType,
        description: m.description,
        items: m.items,
        calories: m.calories,
        proteinG: m.proteinG,
        carbsG: m.carbsG,
        fatG: m.fatG,
        sodiumMg: m.sodiumMg,
        hasPhoto: Boolean(m.photoThumb),
        usedAi: m.usedAi,
        createdAt: m.createdAt,
      })),
    };
  });

  const mealDates = new Set(meals.map((m) => m.date));
  for (const date of mealDates) {
    if (!daysOut.some((d) => d.date === date)) {
      const dayMeals = mealsByDate.get(date) ?? [];
      daysOut.push({
        date,
        weightLb: null,
        waistIn: null,
        bloodPressure: null,
        sleepHours: null,
        steps: null,
        activeCalories: null,
        restingHr: null,
        alcoholDrinks: null,
        mood: null,
        stress: null,
        notes: null,
        nutrition: dayNutrition(undefined, dayMeals),
        meals: dayMeals.map((m) => ({
          id: m.id,
          mealType: m.mealType,
          description: m.description,
          items: m.items,
          calories: m.calories,
          proteinG: m.proteinG,
          carbsG: m.carbsG,
          fatG: m.fatG,
          sodiumMg: m.sodiumMg,
          hasPhoto: Boolean(m.photoThumb),
          usedAi: m.usedAi,
          createdAt: m.createdAt,
        })),
      });
    }
  }
  daysOut.sort((a, b) => a.date.localeCompare(b.date));

  const latestBp = [...daysOut].reverse().find((d) => d.bloodPressure);
  const alerts: string[] = [];
  if (latestBp?.bloodPressure?.flag === "crisis") {
    alerts.push("Presión muy alta (≥180/120). Consulta a tu médico ahora.");
  } else if (latestBp?.bloodPressure?.flag === "high") {
    alerts.push("Lectura ≥140/90. Sigue tu medicación y coméntalo con tu médico.");
  }

  return json({
    generatedAt: new Date().toISOString(),
    person: {
      name: PLAN.name,
      age: PLAN.age,
      conditions: PLAN.conditions,
    },
    plan: {
      startDate: PLAN.startDate,
      endDate: PLAN.endDate,
      startWeightLb: PLAN.startWeightLb,
      goalWeightLb: PLAN.goalWeightLb,
      calorieTarget: PLAN.calorieTarget,
      proteinTargetG: PLAN.proteinTargetG,
      sodiumTargetMg: PLAN.sodiumTargetMg,
    },
    sportFocus: {
      sport: settings.sportFocus,
      label: sportDef(settings.sportFocus).label,
      weeklySessionTarget: settings.weeklySessionTarget,
      note: "If sportFocus changes, adapt the training plan to that sport. Sessions this week should be counted across all sports, with emphasis on the focus sport.",
    },
    range: { from, to, days },
    days: daysOut,
    workouts: workouts.map((w) => ({
      id: w.id,
      date: w.date,
      sport: w.sport,
      sportLabel: sportDef(w.sport).label,
      type: w.type,
      title: w.title ?? null,
      durationMin: w.durationMin ?? null,
      avgHr: w.avgHr ?? null,
      rpe: w.rpe ?? null,
      distanceKm: w.distanceKm ?? null,
      paceMinPerKm: w.paceMinPerKm ?? null,
      speedKmh: w.speedKmh ?? null,
      laps: w.laps ?? null,
      indoor: w.indoor ?? null,
      notes: w.notes ?? null,
      source: w.source,
    })),
    mealTotals: mealTotals(meals),
    alerts,
    disclaimer:
      "Registro personal. Las fotos de comida son estimaciones aproximadas. No sustituye consulta médica.",
  });
}
