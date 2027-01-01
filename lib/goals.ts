import { addDays } from "./dates";
import { PLAN } from "./plan";

/** The personal side of the plan: who it is for and what they are aiming at. */
export type Goals = {
  name: string;
  age: number;
  sex: "male" | "female";
  startDate: string;
  endDate: string;
  weeks: number;
  startWeightLb: number;
  goalWeightLb: number;
  conditions: string[];
  /** Training days, Monday = 1. */
  gymDays: number[];
  gymWindow: string;
};

/** Genesis's plan as it was set up (the app's original constants). */
export const OWNER_GOALS: Goals = {
  name: PLAN.name,
  age: PLAN.age,
  sex: PLAN.sex,
  startDate: PLAN.startDate,
  endDate: PLAN.endDate,
  weeks: PLAN.weeks,
  startWeightLb: PLAN.startWeightLb,
  goalWeightLb: PLAN.goalWeightLb,
  conditions: [...PLAN.conditions],
  gymDays: [...PLAN.gymDays],
  gymWindow: PLAN.gymWindow,
};

/** What a profile may set (all optional; missing parts come from `base`). */
export type GoalFields = {
  displayName?: string;
  age?: number | null;
  sex?: "male" | "female" | null;
  startDate?: string | null;
  startWeightLb?: number | null;
  goalWeightLb?: number | null;
  weeks?: number | null;
  conditionsText?: string;
  days?: number[];
  timeOfDay?: string;
};

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/**
 * Goals for one person. Genesis starts from his original plan; anyone else starts
 * from neutral defaults and fills the rest in their profile.
 */
export function goalsFor(isOwner: boolean, fields: GoalFields, today: string): Goals {
  const base: Goals = isOwner
    ? OWNER_GOALS
    : {
        name: fields.displayName || "Tú",
        age: 40,
        sex: "male",
        startDate: today,
        endDate: addDays(today, 12 * 7 - 1),
        weeks: 12,
        startWeightLb: 200,
        goalWeightLb: 180,
        conditions: [],
        gymDays: [1, 3, 5],
        gymWindow: "",
      };
  const weeks = fields.weeks && fields.weeks >= 2 && fields.weeks <= 104 ? Math.round(fields.weeks) : base.weeks;
  const startDate = isDay(fields.startDate) ? fields.startDate : base.startDate;
  const conditions = fields.conditionsText?.trim()
    ? fields.conditionsText
        .split(/[,;\n]/)
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, 8)
    : base.conditions;
  return {
    name: fields.displayName?.trim() || base.name,
    age: fields.age && fields.age >= 14 && fields.age <= 100 ? Math.round(fields.age) : base.age,
    sex: fields.sex === "female" || fields.sex === "male" ? fields.sex : base.sex,
    startDate,
    endDate: isDay(fields.startDate) || fields.weeks ? addDays(startDate, weeks * 7 - 1) : base.endDate,
    weeks,
    startWeightLb: fields.startWeightLb && fields.startWeightLb > 60 ? fields.startWeightLb : base.startWeightLb,
    goalWeightLb: fields.goalWeightLb && fields.goalWeightLb > 60 ? fields.goalWeightLb : base.goalWeightLb,
    conditions,
    gymDays: fields.days?.length ? fields.days : base.gymDays,
    gymWindow: fields.timeOfDay ?? base.gymWindow,
  };
}

/** A sentence about the person for AI prompts. */
export function personLine(g: Goals) {
  const who = g.sex === "female" ? "una mujer" : "un hombre";
  const cond = g.conditions.length ? ` (${g.conditions.join(", ")})` : "";
  return `${g.name}, ${who} de ${g.age} años en República Dominicana${cond}, empezó en ~${Math.round(g.startWeightLb)} lb con meta ${Math.round(g.goalWeightLb)} lb`;
}

export function hasHypertension(g: Goals) {
  return g.conditions.some((c) => /hipertens|presi[oó]n alta/i.test(c));
}
