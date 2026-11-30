import type { MealSplitPct, MealType } from "./plan";
import type { SportId } from "./sports";

export type LogSource = "manual" | "apple_health" | "merged";

export type DailyLog = {
  date: string;
  weightLb?: number;
  waistIn?: number;
  bpSystolic?: number;
  bpDiastolic?: number;
  pulse?: number;
  sleepHours?: number;
  bedtime?: string;
  steps?: number;
  activeCalories?: number;
  restingHr?: number;
  hrvMs?: number;
  alcoholDrinks?: number;
  caloriesManual?: number;
  proteinManualG?: number;
  mood?: number;
  stress?: number;
  hunger?: number;
  notes?: string;
  source?: LogSource;
  updatedAt: string;
};

export type Workout = {
  id: string;
  date: string;
  sport: SportId;
  type: string;
  title?: string;
  durationMin?: number;
  avgHr?: number;
  rpe?: number;
  distanceKm?: number;
  paceMinPerKm?: number;
  speedKmh?: number;
  laps?: number;
  indoor?: boolean;
  notes?: string;
  start?: string;
  source: LogSource;
  externalId?: string;
};

export type AppSettings = {
  sportFocus: SportId;
  weeklySessionTarget: number;
  calorieTarget: number;
  proteinTargetG: number;
  mealSplit: MealSplitPct;
  updatedAt: string;
};

export type DayFood = {
  date: string;
  calorieTarget: number;
  chosenStyle: string | null;
  updatedAt: string;
};

export type MenuPref = {
  menuItemId: string;
  picks: number;
  swapsIn: number;
  swapsOut: number;
};

export type FoodItem = {
  name: string;
  portion: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  sodiumMg: number;
};

export type ClarifyQuestion = {
  id: string;
  prompt: string;
  options: { id: string; label: string }[];
};

export type MealEstimate = {
  mealType: MealType;
  description: string;
  items: FoodItem[];
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  sodiumMg: number;
  questions: ClarifyQuestion[];
  assumptions: string[];
  usedAi: boolean;
};

export type Meal = {
  id: string;
  date: string;
  mealType: MealType;
  description: string;
  items: FoodItem[];
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  sodiumMg: number;
  answers: Record<string, string>;
  photoThumb?: string;
  usedAi: boolean;
  createdAt: string;
};

export type PlannedMeal = {
  id: string;
  date: string;
  mealType: MealType;
  menuItemId: string;
  name: string;
  portion: string;
  calories: number;
  proteinG: number;
  scale?: number;
  lowSodium?: boolean;
  dayStyle?: string;
  createdAt: string;
};

export type StoreData = {
  logs: Record<string, DailyLog>;
  workouts: Workout[];
  meals: Meal[];
  plannedMeals?: PlannedMeal[];
  dayFood?: Record<string, DayFood>;
  menuPrefs?: Record<string, MenuPref>;
  settings?: AppSettings;
};

export type IngestPayload = {
  date?: string;
  weight_lb?: number;
  waist_in?: number;
  steps?: number;
  active_calories?: number;
  active_energy_kcal?: number;
  resting_hr?: number;
  resting_heart_rate?: number;
  rhr?: number;
  hrv?: number;
  hrv_ms?: number;
  hrv_rmssd?: number;
  heart_rate_variability?: number;
  sleep_hours?: number;
  sleep?: number;
  bedtime?: string;
  sleep_bedtime?: string;
  sleep_start?: string;
  in_bed_time?: string;
  hunger?: number;
  mood?: number;
  stress?: number;
  alcohol_drinks?: number;
  drinks?: number;
  blood_pressure?: {
    systolic?: number;
    diastolic?: number;
    pulse?: number;
  };
  bp_systolic?: number;
  bp_diastolic?: number;
  pulse?: number;
  workouts?: Array<{
    id?: string;
    sport?: string;
    type?: string;
    name?: string;
    title?: string;
    duration_min?: number;
    duration_minutes?: number;
    avg_hr?: number;
    average_hr?: number;
    rpe?: number;
    distance_km?: number;
    distance_m?: number;
    pace_min_per_km?: number;
    speed_kmh?: number;
    laps?: number;
    indoor?: boolean;
    notes?: string;
    start?: string;
  }>;
};

export type HealthStore = {
  getLog: (date: string) => Promise<DailyLog | undefined>;
  listLogs: (from: string, to: string) => Promise<DailyLog[]>;
  upsertLog: (log: DailyLog) => Promise<DailyLog>;
  listWorkouts: (from: string, to: string) => Promise<Workout[]>;
  upsertWorkout: (workout: Workout) => Promise<Workout>;
  deleteWorkout: (id: string) => Promise<void>;
  listMeals: (from: string, to: string) => Promise<Meal[]>;
  addMeal: (meal: Meal) => Promise<Meal>;
  deleteMeal: (id: string) => Promise<void>;
  listPlanned: (from: string, to: string) => Promise<PlannedMeal[]>;
  addPlanned: (plan: PlannedMeal) => Promise<PlannedMeal>;
  deletePlanned: (id: string) => Promise<void>;
  replacePlannedMeals: (date: string, mealTypes: MealType[], meals: PlannedMeal[]) => Promise<PlannedMeal[]>;
  getDayFood: (date: string) => Promise<DayFood | undefined>;
  upsertDayFood: (row: DayFood) => Promise<DayFood>;
  getPrefs: () => Promise<Record<string, MenuPref>>;
  recordPref: (itemId: string, kind: "pick" | "swapIn" | "swapOut") => Promise<MenuPref>;
  getSettings: () => Promise<AppSettings>;
  updateSettings: (
    patch: Partial<
      Pick<AppSettings, "sportFocus" | "weeklySessionTarget" | "calorieTarget" | "proteinTargetG" | "mealSplit">
    >,
  ) => Promise<AppSettings>;
};
