import { PLAN } from "@/lib/plan";
import { addDays, isValidDate, todayDate } from "@/lib/dates";
import {
  computeBadges,
  complianceStreak,
  hoyToca,
  weekSessionCounts,
  weightProgress,
} from "@/lib/gamification";
import { json, requireIngest } from "@/lib/http";
import { DAY_PLAN_STYLES } from "@/lib/day-plans";
import { dayPlanSnapshot } from "@/lib/day-plan-state";
import { committedNutrition, suggestForDay } from "@/lib/menu";
import { sportDef } from "@/lib/sports";
import { sanitizeRoutine } from "@/lib/routine";
import { sanitizeSwaps, withSwaps } from "@/lib/exercise-swaps";
import { loadGoals } from "@/lib/plan-docs";
import {
  bpFlag,
  dayNutrition,
  loggedDateSet,
  loggingStreak,
  mealTotals,
} from "@/lib/stats";
import type { DailyLog, Meal } from "@/lib/types";

function mealLite(m: Meal) {
  return {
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
  };
}

function dayPayload(date: string, log: DailyLog | undefined, dayMeals: Meal[]) {
  const nutrition = dayNutrition(log, dayMeals);
  return {
    date,
    weightLb: log?.weightLb ?? null,
    waistIn: log?.waistIn ?? null,
    bloodPressure:
      log?.bpSystolic != null && log?.bpDiastolic != null
        ? {
            systolic: log.bpSystolic,
            diastolic: log.bpDiastolic,
            pulse: log.pulse ?? null,
            flag: bpFlag(log.bpSystolic, log.bpDiastolic),
          }
        : null,
    pulse: log?.pulse ?? null,
    sleepHours: log?.sleepHours ?? null,
    bedtime: log?.bedtime ?? null,
    steps: log?.steps ?? null,
    activeCalories: log?.activeCalories ?? null,
    restingHr: log?.restingHr ?? null,
    hrvMs: log?.hrvMs ?? null,
    alcoholDrinks: log?.alcoholDrinks ?? null,
    mood: log?.mood ?? null,
    stress: log?.stress ?? null,
    hunger: log?.hunger ?? null,
    notes: log?.notes ?? null,
    nutrition,
    meals: dayMeals.map(mealLite),
  };
}

export async function GET(req: Request) {
  const who = await requireIngest(req);
  if (who instanceof Response) return who;

  const url = new URL(req.url);
  const days = Math.min(90, Math.max(1, Number(url.searchParams.get("days") || 7)));
  const toParam = url.searchParams.get("to");
  const to = isValidDate(toParam ?? undefined) ? toParam! : todayDate();
  const from = addDays(to, -(days - 1));

  const store = who.store;
  const goals = await loadGoals(store, who.userId);
  const savedRoutineDoc = await store.getDoc("routine").catch(() => undefined);
  const savedRoutine = savedRoutineDoc ? sanitizeRoutine(savedRoutineDoc) : null;
  const swaps = sanitizeSwaps(await store.getDoc("swaps").catch(() => undefined), to);
  const [logs, workouts, meals, settings, planned, todaySnap] = await Promise.all([
    store.listLogs(from, to),
    store.listWorkouts(from, to),
    store.listMeals(from, to),
    store.getSettings(),
    store.listPlanned(from, to),
    dayPlanSnapshot(who.store, to),
  ]);

  const mealsByDate = new Map<string, Meal[]>();
  for (const m of meals) {
    const list = mealsByDate.get(m.date) ?? [];
    list.push(m);
    mealsByDate.set(m.date, list);
  }

  const daysOut = logs.map((log) => dayPayload(log.date, log, mealsByDate.get(log.date) ?? []));

  const seen = new Set(daysOut.map((d) => d.date));
  for (const date of mealsByDate.keys()) {
    if (!seen.has(date)) {
      daysOut.push(dayPayload(date, undefined, mealsByDate.get(date) ?? []));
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

  const logged = loggedDateSet(logs, meals, workouts);
  const logStreak = loggingStreak(logged, to, goals.startDate);
  const comply = complianceStreak(logs, meals, workouts, to, goals);
  const todayMeals = mealsByDate.get(to) ?? [];
  const todayLog = logs.find((l) => l.date === to);
  const todayNutrition = dayNutrition(todayLog, todayMeals);
  const todayPlanned = planned.filter((p) => p.date === to);
  const committed = committedNutrition(todayMeals, todayPlanned);
  const calorieTarget = todaySnap.calorieTarget;
  const proteinTargetG = todaySnap.proteinTargetG;
  const chosenDef = DAY_PLAN_STYLES.find((s) => s.id === todaySnap.chosenStyle);

  return json({
    generatedAt: new Date().toISOString(),
    person: {
      name: goals.name,
      age: goals.age,
      conditions: goals.conditions,
    },
    plan: {
      startDate: goals.startDate,
      endDate: goals.endDate,
      startWeightLb: goals.startWeightLb,
      goalWeightLb: goals.goalWeightLb,
      // One target only: the one set in the app (settings / today's plan), same as the dashboard.
      calorieTarget,
      proteinTargetG,
      sodiumTargetMg: PLAN.sodiumTargetMg,
      sleepTargetHours: PLAN.sleepTargetHours,
      gymDays: goals.gymDays,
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
      maxHr: w.maxHr ?? null,
      rpe: w.rpe ?? null,
      distanceKm: w.distanceKm ?? null,
      activeKcal: w.activeKcal ?? null,
      paceMinPerKm: w.paceMinPerKm ?? null,
      speedKmh: w.speedKmh ?? null,
      laps: w.laps ?? null,
      indoor: w.indoor ?? null,
      notes: w.notes ?? null,
      source: w.source,
    })),
    mealTotals: mealTotals(meals),
    progress: weightProgress(logs, goals),
    hoyToca: withSwaps(hoyToca(to, savedRoutine, goals), swaps),
    streaks: {
      logging: logStreak,
      compliance: comply,
    },
    remaining: {
      calories: calorieTarget - committed.calories,
      proteinG: Math.max(0, proteinTargetG - committed.proteinG),
    },
    nutritionTargets: {
      calorieTarget,
      defaultCalorieTarget: todaySnap.defaultCalorieTarget,
      proteinTargetG,
      mealSplit: todaySnap.split,
    },
    eaten: {
      calories: todayNutrition.calories,
      proteinG: todayNutrition.proteinG,
    },
    planned: {
      calories: todayPlanned.reduce((s, p) => s + p.calories, 0),
      proteinG: todayPlanned.reduce((s, p) => s + p.proteinG, 0),
      items: todayPlanned,
    },
    chosenPlan: {
      style: todaySnap.chosenStyle,
      label: chosenDef?.label ?? null,
      calorieTarget,
      planned: todaySnap.plannedTotals,
      eaten: todaySnap.eatenTotals,
    },
    suggestions: suggestForDay({
      date: to,
      eaten: todayMeals,
      planned: todayPlanned,
      calorieTarget,
      proteinTarget: proteinTargetG,
    }),
    weeklySessions: weekSessionCounts(workouts, to, settings.weeklySessionTarget, goals),
    badges: computeBadges({
      logs,
      meals,
      workouts,
      today: to,
      loggingStreak: logStreak,
      complianceStreak: comply,
      weeklyTarget: settings.weeklySessionTarget,
      goals,
    }),
    alerts,
    disclaimer:
      "Registro personal. Las fotos de comida son estimaciones aproximadas. No sustituye consulta médica.",
  });
}
