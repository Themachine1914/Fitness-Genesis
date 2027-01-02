import { PLAN } from "@/lib/plan";
import { planDayNumber, startOfWeekMonday, todayDate } from "@/lib/dates";
import {
  computeBadges,
  complianceStreak,
  hoyToca,
  weekSessionCounts,
  weightProgress,
} from "@/lib/gamification";
import { json, requireUser } from "@/lib/http";
import { dayPlanSnapshot } from "@/lib/day-plan-state";
import { committedNutrition, suggestForDay } from "@/lib/menu";
import { sportDef } from "@/lib/sports";
import { sanitizeRoutine } from "@/lib/routine";
import { sanitizeSwaps, withSwaps } from "@/lib/exercise-swaps";
import { goalsFromProfile, loadProfile } from "@/lib/plan-docs";
import { storageMode } from "@/lib/store";
import {
  bpFlag,
  chartDates,
  dayNutrition,
  loggedDateSet,
  loggingStreak,
  neverFailTwice,
  sleepAverage,
  weekAlcohol,
  weekWorkouts,
  weightProjection,
} from "@/lib/stats";

export async function GET() {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const today = todayDate();
  const store = who.store;
  const savedRoutineDoc = await store.getDoc("routine").catch(() => undefined);
  const savedRoutine = savedRoutineDoc ? sanitizeRoutine(savedRoutineDoc) : null;
  const profile = await loadProfile(store);
  const goals = goalsFromProfile(who.userId, profile);
  const swaps = sanitizeSwaps(await store.getDoc("swaps").catch(() => undefined), today);
  // Look back far enough for streaks and charts even before the plan's start date.
  const from = goals.startDate < today ? goals.startDate : today;
  const to = today > goals.endDate ? goals.endDate : today;
  const [logs, workouts, meals, settings, planned, food] = await Promise.all([
    store.listLogs(from, to),
    store.listWorkouts(from, to),
    store.listMeals(from, to),
    store.getSettings(),
    store.listPlanned(today, today),
    dayPlanSnapshot(who.store, today),
  ]);

  const logged = loggedDateSet(logs, meals, workouts);
  const todayMeals = meals.filter((m) => m.date === today);
  const todayLog = logs.find((l) => l.date === today);
  const nutrition = dayNutrition(todayLog, todayMeals);
  const ww = weekWorkouts(workouts, today, settings.weeklySessionTarget);
  const focusDone = ww.done.filter((w) => w.sport === settings.sportFocus || w.sport === "walking").length;
  const sleep = sleepAverage(logs, 7, today);
  const alcohol = weekAlcohol(logs, today);
  const latestBp = [...logs].reverse().find((l) => l.bpSystolic != null && l.bpDiastolic != null);
  const flag = bpFlag(latestBp?.bpSystolic, latestBp?.bpDiastolic);
  const logStreak = loggingStreak(logged, today, goals.startDate);
  const comply = complianceStreak(logs, meals, workouts, today, goals);
  const progress = weightProgress(logs, goals);
  const weeks = weekSessionCounts(workouts, today, settings.weeklySessionTarget, goals);
  const weekStart = startOfWeekMonday(today);
  const weekHasWaist = logs.some((l) => l.date >= weekStart && l.date <= today && l.waistIn != null);

  const dates = chartDates(today, goals);
  const logByDate = new Map(logs.map((l) => [l.date, l]));
  const weightSeries = dates.map((date) => ({
    date,
    weight: logByDate.get(date)?.weightLb ?? null,
    goal: goals.goalWeightLb,
    pace1: Math.round(weightProjection(date, 1, goals) * 10) / 10,
    pace15: Math.round(weightProjection(date, 1.5, goals) * 10) / 10,
  }));
  const bpSeries = logs
    .filter((l) => l.bpSystolic != null && l.bpDiastolic != null)
    .map((l) => ({
      date: l.date,
      systolic: l.bpSystolic,
      diastolic: l.bpDiastolic,
      pulse: l.pulse ?? null,
      flag: bpFlag(l.bpSystolic, l.bpDiastolic),
    }));
  const sleepSeries = dates.map((date) => ({
    date,
    sleep: logByDate.get(date)?.sleepHours ?? null,
    target: PLAN.sleepTargetHours,
  }));
  const heartSeries = dates.map((date) => ({
    date,
    restingHr: logByDate.get(date)?.restingHr ?? null,
    hrvMs: logByDate.get(date)?.hrvMs ?? null,
  }));

  const calorieTarget = food.calorieTarget;
  const proteinTargetG = food.proteinTargetG;
  const committed = committedNutrition(todayMeals, planned);
  const kcalRemaining = calorieTarget - committed.calories;
  const proteinRemaining = Math.max(0, proteinTargetG - committed.proteinG);
  const suggestions = suggestForDay({
    date: today,
    eaten: todayMeals,
    planned,
    calorieTarget,
    proteinTarget: proteinTargetG,
  });
  const plannedTotals = planned.reduce(
    (a, p) => ({ calories: a.calories + p.calories, proteinG: a.proteinG + p.proteinG }),
    { calories: 0, proteinG: 0 },
  );

  return json({
    today,
    dayNumber: planDayNumber(today, goals.startDate),
    goals,
    storage: storageMode(),
    todayLog: todayLog ?? null,
    nutrition,
    meals: todayMeals,
    streak: logStreak,
    complianceStreak: comply,
    neverFail: neverFailTwice(logged, today, goals.startDate),
    sportFocus: {
      sport: settings.sportFocus,
      label: sportDef(settings.sportFocus).label,
      weeklySessionTarget: settings.weeklySessionTarget,
      calorieTarget,
      proteinTargetG,
      defaultCalorieTarget: food.defaultCalorieTarget,
      mealSplit: food.split,
    },
    chosenStyle: food.chosenStyle,
    generatedPlans: food.generated,
    planned,
    plannedTotals,
    suggestions,
    todayWorkouts: workouts.filter((w) => w.date === today),
    workoutsWeek: {
      done: ww.done.length,
      target: ww.target,
      focusDone,
      sessions: ww.done,
    },
    sleep,
    alcohol: alcohol.drinks,
    latestBp: latestBp
      ? {
          date: latestBp.date,
          systolic: latestBp.bpSystolic,
          diastolic: latestBp.bpDiastolic,
          pulse: latestBp.pulse ?? null,
          flag,
        }
      : null,
    weightSeries,
    bpSeries,
    sleepSeries,
    heartSeries,
    weeklySessions: weeks,
    progress,
    hoyToca: withSwaps(hoyToca(today, savedRoutine, goals), swaps, profile),
    kcalRemaining,
    proteinRemaining,
    weekHasWaist,
    checkin: {
      mood: todayLog?.mood ?? null,
      stress: todayLog?.stress ?? null,
      hunger: todayLog?.hunger ?? null,
      complete: todayLog?.mood != null && todayLog?.stress != null && todayLog?.hunger != null,
    },
    badges: computeBadges({
      logs,
      meals,
      workouts,
      today,
      loggingStreak: logStreak,
      complianceStreak: comply,
      weeklyTarget: settings.weeklySessionTarget,
      goals,
    }),
  });
}
