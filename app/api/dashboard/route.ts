import { PLAN } from "@/lib/plan";
import { addDays, planDayNumber, todayDate } from "@/lib/dates";
import { json, requireUser } from "@/lib/http";
import { sportDef } from "@/lib/sports";
import { getStore, storageMode } from "@/lib/store";
import {
  bpFlag,
  chartDates,
  dayNutrition,
  loggingStreak,
  neverFailTwice,
  sleepAverage,
  weekAlcohol,
  weekWorkouts,
  weightProjection,
} from "@/lib/stats";

export async function GET() {
  const denied = await requireUser();
  if (denied) return denied;
  const today = todayDate();
  const store = getStore();
  const from = PLAN.startDate;
  const to = today > PLAN.endDate ? PLAN.endDate : today;
  const [logs, workouts, meals, settings] = await Promise.all([
    store.listLogs(from, addDays(to, 0)),
    store.listWorkouts(from, to),
    store.listMeals(today, today),
    store.getSettings(),
  ]);
  const weekMeals = await store.listMeals(addDays(today, -6), today);
  const logged = new Set(
    logs
      .filter(
        (l) =>
          l.weightLb != null ||
          l.bpSystolic != null ||
          l.sleepHours != null ||
          l.steps != null ||
          l.notes ||
          l.mood != null,
      )
      .map((l) => l.date),
  );
  meals.forEach((m) => logged.add(m.date));
  weekMeals.forEach((m) => logged.add(m.date));

  const todayLog = logs.find((l) => l.date === today);
  const nutrition = dayNutrition(todayLog, meals);
  const ww = weekWorkouts(workouts, today, settings.weeklySessionTarget);
  const focusDone = ww.done.filter((w) => w.sport === settings.sportFocus).length;
  const sleep = sleepAverage(logs, 7, today);
  const alcohol = weekAlcohol(logs, today);
  const latestBp = [...logs].reverse().find((l) => l.bpSystolic != null && l.bpDiastolic != null);
  const flag = bpFlag(latestBp?.bpSystolic, latestBp?.bpDiastolic);

  const dates = chartDates(today);
  const weightByDate = new Map(logs.filter((l) => l.weightLb != null).map((l) => [l.date, l.weightLb as number]));
  const weightSeries = dates.map((date) => ({
    date,
    weight: weightByDate.get(date) ?? null,
    goal: PLAN.goalWeightLb,
    pace1: Math.round(weightProjection(date, 1) * 10) / 10,
    pace15: Math.round(weightProjection(date, 1.5) * 10) / 10,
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

  return json({
    today,
    dayNumber: planDayNumber(today),
    storage: storageMode(),
    todayLog: todayLog ?? null,
    nutrition,
    meals,
    streak: loggingStreak(logged, today),
    neverFail: neverFailTwice(logged, today),
    sportFocus: {
      sport: settings.sportFocus,
      label: sportDef(settings.sportFocus).label,
      weeklySessionTarget: settings.weeklySessionTarget,
    },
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
  });
}
