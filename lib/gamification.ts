import { PLAN } from "./plan";
import { addDays, startOfWeekMonday, weekdayMon0 } from "./dates";
import { isDayLogged, isGymDay } from "./stats";
import type { DailyLog, Meal, Workout } from "./types";
import { round1 } from "./utils";
import { OWNER_GOALS, type Goals } from "./goals";
import { kindLabel, routineDayFor, type Exercise, type Routine } from "./routine";

export type HoyKind = "gym" | "walk" | "rest";

export type HoyToca = {
  kind: HoyKind;
  title: string;
  hint: string;
  window?: string;
  /** From his saved weekly routine, when there is one. */
  exercises?: Exercise[];
  minutes?: number;
  fromRoutine?: boolean;
};

export type WeightProgress = {
  startLb: number;
  goalLb: number;
  currentLb: number | null;
  lostLb: number;
  remainingLb: number;
  pct: number;
};

export type Badge = {
  id: string;
  emoji: string;
  title: string;
  hint: string;
  earned: boolean;
};

/** Today's training. Uses his saved weekly routine when he has one; otherwise the fixed Mon/Wed/Fri plan. */
export function hoyToca(date: string, routine?: Routine | null, g: Goals = OWNER_GOALS): HoyToca {
  if (routine) {
    const day = routineDayFor(routine, date);
    const kind: HoyKind = day.kind === "fuerza" ? "gym" : day.kind === "descanso" ? "rest" : "walk";
    return {
      kind,
      title: day.title,
      hint: day.kind === "descanso" ? "Recupera. Una caminata suave si te provoca." : `${day.minutes} minutos de ${kindLabel(day.kind).toLowerCase()}`,
      exercises: day.exercises,
      minutes: day.minutes,
      fromRoutine: true,
    };
  }
  if (isGymDay(date, g.gymDays)) {
    return {
      kind: "gym",
      title: "Gimnasio",
      hint: "Día de fuerza",
      window: g.gymWindow || undefined,
    };
  }
  const dow = weekdayMon0(date); // 0=Mon … 6=Sun
  if (dow === 6) {
    return {
      kind: "rest",
      title: "Descanso",
      hint: "Caminata suave o off. Recupera.",
    };
  }
  return {
    kind: "walk",
    title: "Caminata / descanso activo",
    hint: "Piernas ligeras, no es día de gym.",
  };
}

export function latestWeight(logs: DailyLog[]): { date: string; lb: number } | null {
  for (let i = logs.length - 1; i >= 0; i--) {
    const lb = logs[i].weightLb;
    if (lb != null) return { date: logs[i].date, lb };
  }
  return null;
}

export function weightProgress(logs: DailyLog[], g: Goals = OWNER_GOALS): WeightProgress {
  const current = latestWeight(logs)?.lb ?? null;
  const lost = current == null ? 0 : round1(g.startWeightLb - current);
  const span = Math.max(1, g.startWeightLb - g.goalWeightLb);
  const remaining = current == null ? span : round1(Math.max(0, current - g.goalWeightLb));
  const pct = Math.max(0, Math.min(100, Math.round((lost / span) * 100)));
  return {
    startLb: g.startWeightLb,
    goalLb: g.goalWeightLb,
    currentLb: current,
    lostLb: lost,
    remainingLb: remaining,
    pct,
  };
}

export function isCompliantDay(
  date: string,
  log: DailyLog | undefined,
  mealCount: number,
  dayWorkouts: Workout[],
  gymDays: readonly number[] = OWNER_GOALS.gymDays,
): boolean {
  if (!isDayLogged(log, mealCount, dayWorkouts.length)) return false;
  if (!isGymDay(date, gymDays)) return true;
  return dayWorkouts.length > 0;
}

export function complianceStreak(
  logs: DailyLog[],
  meals: Meal[],
  workouts: Workout[],
  today: string,
  g: Goals = OWNER_GOALS,
): number {
  const logByDate = new Map(logs.map((l) => [l.date, l]));
  const mealsByDate = groupCount(meals);
  const workoutsByDate = groupWorkouts(workouts);

  const compliant = (date: string) =>
    isCompliantDay(date, logByDate.get(date), mealsByDate.get(date) ?? 0, workoutsByDate.get(date) ?? [], g.gymDays);

  let cursor = today;
  if (!compliant(today) && today >= g.startDate) {
    cursor = addDays(today, -1);
  }

  let streak = 0;
  while (cursor >= g.startDate) {
    if (!compliant(cursor)) break;
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function weekSessionCounts(workouts: Workout[], today: string, target: number, g: Goals = OWNER_GOALS) {
  const weeks: { week: number; label: string; start: string; end: string; sessions: number; target: number; complete: boolean }[] =
    [];
  const firstMonday = startOfWeekMonday(g.startDate);
  for (let i = 0; i < g.weeks; i++) {
    const start = addDays(firstMonday, i * 7);
    const end = addDays(start, 6);
    if (start > today) break;
    const sessions = workouts.filter((w) => w.date >= start && w.date <= end).length;
    weeks.push({
      week: i + 1,
      label: `S${i + 1}`,
      start,
      end,
      sessions,
      target,
      complete: sessions >= target,
    });
  }
  return weeks;
}

export function computeBadges(opts: {
  logs: DailyLog[];
  meals: Meal[];
  workouts: Workout[];
  today: string;
  loggingStreak: number;
  complianceStreak: number;
  weeklyTarget: number;
  goals?: Goals;
}): Badge[] {
  const { logs, meals, workouts, today, loggingStreak: logStreak, complianceStreak: comply, weeklyTarget } = opts;
  const g = opts.goals ?? OWNER_GOALS;
  const progress = weightProgress(logs, g);
  const weeks = weekSessionCounts(workouts, today, weeklyTarget, g);
  const completeWeeks = weeks.filter((w) => w.complete).length;
  const hasLog = logs.length + meals.length + workouts.length > 0;
  const hasGym = workouts.some((w) => w.sport === "gym" || isGymDay(w.date, g.gymDays));
  const checkinDays = logs.filter((l) => l.mood != null && l.stress != null && l.hunger != null).length;
  const sleep7 = consecutiveSleepTarget(logs, today, PLAN.sleepTargetHours, g.startDate);

  const badges: Badge[] = [
    {
      id: "primer_paso",
      emoji: "🌱",
      title: "Primer paso",
      hint: "Primer registro del plan",
      earned: hasLog,
    },
    {
      id: "primer_gym",
      emoji: "🏋️",
      title: "Entrada al gym",
      hint: "Primera sesión de fuerza",
      earned: hasGym,
    },
    {
      id: "checkin",
      emoji: "⚡",
      title: "Check-in",
      hint: "Ánimo + estrés + hambre en un día",
      earned: checkinDays > 0,
    },
    {
      id: "racha_7",
      emoji: "🔥",
      title: "Racha 7",
      hint: "7 días seguidos registrando",
      earned: logStreak >= 7 || comply >= 7,
    },
    {
      id: "racha_14",
      emoji: "🔥",
      title: "Racha 14",
      hint: "Dos semanas sin romper el hábito",
      earned: logStreak >= 14 || comply >= 14,
    },
    {
      id: "racha_21",
      emoji: "🏆",
      title: "Racha 21",
      hint: "Tres semanas de cumplimiento",
      earned: comply >= 21 || logStreak >= 21,
    },
    {
      id: "sueno_7",
      emoji: "😴",
      title: "7 h × 7",
      hint: "Una semana durmiendo 7 h o más",
      earned: sleep7,
    },
  ];

  for (const lb of [5, 10, 15, 20, 25, 30, 35, 40]) {
    badges.push({
      id: `menos_${lb}`,
      emoji: "⚖️",
      title: `−${lb} lb`,
      hint: `${Math.round(g.startWeightLb)} → ${Math.round(g.startWeightLb) - lb} lb`,
      earned: progress.lostLb + 1e-9 >= lb,
    });
  }

  for (const week of weeks) {
    badges.push({
      id: `semana_${week.week}`,
      emoji: week.complete ? "🥇" : "🏅",
      title: `${week.label} · ${week.sessions}/${week.target}`,
      hint: `Sesiones ${week.start.slice(5)} – ${week.end.slice(5)}`,
      earned: week.complete,
    });
  }

  if (completeWeeks >= 4) {
    badges.push({
      id: "mes_fuerza",
      emoji: "💪",
      title: "Mes de fuerza",
      hint: "4 semanas con 3/3 sesiones",
      earned: true,
    });
  }

  return badges;
}

function consecutiveSleepTarget(logs: DailyLog[], today: string, hours: number, startDate: string): boolean {
  const byDate = new Map(logs.map((l) => [l.date, l.sleepHours]));
  let n = 0;
  for (let i = 0; i < 14; i++) {
    const date = addDays(today, -i);
    if (date < startDate) break;
    const v = byDate.get(date);
    if (v != null && v >= hours) {
      n += 1;
      if (n >= 7) return true;
    } else {
      n = 0;
    }
  }
  return false;
}

function groupCount(rows: { date: string }[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) map.set(row.date, (map.get(row.date) ?? 0) + 1);
  return map;
}

function groupWorkouts(workouts: Workout[]): Map<string, Workout[]> {
  const map = new Map<string, Workout[]>();
  for (const w of workouts) {
    const list = map.get(w.date) ?? [];
    list.push(w);
    map.set(w.date, list);
  }
  return map;
}
