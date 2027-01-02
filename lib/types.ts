import type { MealSplitPct, MealType, SplitScenarioId } from "./plan";
import type { SportId } from "./sports";
import type { HealthImportRecord, HealthSample } from "./health-import";
import type { ScannedFood } from "./barcode";

export type LastHealthImport = { receivedAt: string; samples: number; workouts: number };

export type PlanDocKey = "profile" | "routine" | "swaps";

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
  maxHr?: number;
  rpe?: number;
  distanceKm?: number;
  activeKcal?: number;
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
  splitScenario: SplitScenarioId;
  weeklyBudgetRd: number | null;
  alcoholShopping: string[];
  /** Size of his own serving ladle, in cups ("mi cucharón"). */
  ladleCups: number;
  updatedAt: string;
};

export type DayFood = {
  date: string;
  calorieTarget: number;
  chosenStyle: string | null;
  splitScenario: SplitScenarioId | null;
  updatedAt: string;
};

export type ShoppingCheck = {
  productId: string;
  rangeStart: string;
  weeks: number;
  bought: boolean;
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
  fiberG?: number;
  sugarG?: number;
  /** Times the amount first logged (3 = three beers instead of one). Missing = 1. */
  scale?: number;
  /** Portion text as first logged, kept when he changes the amount. */
  basePortion?: string;
  /** Home measure the AI used (cucharón, pieza, taza…), when it applies. */
  measure?: string;
  /** How many of that measure the AI saw in the photo. */
  measureCount?: number;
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
  confidence?: number;
  notes?: string[];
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
  shoppingChecks?: ShoppingCheck[];
  settings?: AppSettings;
  healthSamples?: HealthSample[];
  healthImports?: (HealthImportRecord & { receivedAt: string })[];
  docs?: Record<string, Record<string, unknown>>;
  scannedFoods?: Record<string, ScannedFood>;
};

export type IngestWorkout = {
  id?: unknown;
  sport?: unknown;
  type?: unknown;
  name?: unknown;
  title?: unknown;
  duration?: unknown;
  duration_min?: unknown;
  duration_minutes?: unknown;
  duration_seconds?: unknown;
  avg_hr?: unknown;
  average_hr?: unknown;
  heart_rate?: unknown;
  average_heart_rate?: unknown;
  rpe?: unknown;
  distance?: unknown;
  distance_km?: unknown;
  distance_m?: unknown;
  pace_min_per_km?: unknown;
  speed_kmh?: unknown;
  laps?: unknown;
  indoor?: unknown;
  notes?: unknown;
  start?: unknown;
  [key: string]: unknown;
};

export type IngestPayload = {
  date?: unknown;
  workout?: IngestWorkout | IngestWorkout[];
  workouts?: IngestWorkout | IngestWorkout[];
  weight_lb?: unknown;
  waist_in?: unknown;
  steps?: unknown;
  active_calories?: unknown;
  active_energy_kcal?: unknown;
  active_energy?: unknown;
  energy?: unknown;
  resting_hr?: unknown;
  resting_heart_rate?: unknown;
  rhr?: unknown;
  hrv?: unknown;
  hrv_ms?: unknown;
  hrv_rmssd?: unknown;
  heart_rate_variability?: unknown;
  sleep_hours?: unknown;
  sleep?: unknown;
  bedtime?: unknown;
  sleep_bedtime?: unknown;
  sleep_start?: unknown;
  in_bed_time?: unknown;
  hunger?: unknown;
  mood?: unknown;
  stress?: unknown;
  alcohol_drinks?: unknown;
  drinks?: unknown;
  blood_pressure?: {
    systolic?: unknown;
    diastolic?: unknown;
    pulse?: unknown;
  };
  bp_systolic?: unknown;
  bp_diastolic?: unknown;
  pulse?: unknown;
  [key: string]: unknown;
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
  /** Replaces a meal's items and totals (same id and date). */
  updateMeal: (meal: Meal) => Promise<Meal>;
  listPlanned: (from: string, to: string) => Promise<PlannedMeal[]>;
  addPlanned: (plan: PlannedMeal) => Promise<PlannedMeal>;
  deletePlanned: (id: string) => Promise<void>;
  replacePlannedMeals: (date: string, mealTypes: MealType[], meals: PlannedMeal[]) => Promise<PlannedMeal[]>;
  getDayFood: (date: string) => Promise<DayFood | undefined>;
  upsertDayFood: (row: DayFood) => Promise<DayFood>;
  getPrefs: () => Promise<Record<string, MenuPref>>;
  recordPref: (itemId: string, kind: "pick" | "swapIn" | "swapOut") => Promise<MenuPref>;
  listShoppingChecks: (rangeStart: string, weeks: number) => Promise<ShoppingCheck[]>;
  upsertShoppingCheck: (row: ShoppingCheck) => Promise<ShoppingCheck>;
  /** Inserts or updates by (metric, start, source). Returns how many rows were written. */
  upsertHealthSamples: (samples: HealthSample[]) => Promise<number>;
  listHealthSamples: (fromDay: string, toDay: string) => Promise<HealthSample[]>;
  recordHealthImport: (row: HealthImportRecord) => Promise<void>;
  /** The last time this person's phone sent Health data, even if it brought nothing new. */
  lastHealthImport: () => Promise<LastHealthImport | null>;
  getScannedFood: (barcode: string) => Promise<ScannedFood | undefined>;
  listScannedFoods: (limit: number) => Promise<ScannedFood[]>;
  putScannedFood: (food: ScannedFood) => Promise<ScannedFood>;
  /** Plan documents (profile, routine) stored as JSON; `updatedAt` is added on read and write. */
  getDoc: (key: PlanDocKey) => Promise<Record<string, unknown> | undefined>;
  putDoc: (key: PlanDocKey, data: Record<string, unknown>) => Promise<Record<string, unknown>>;
  getSettings: () => Promise<AppSettings>;
  updateSettings: (
    patch: Partial<
      Pick<
        AppSettings,
        | "sportFocus"
        | "weeklySessionTarget"
        | "calorieTarget"
        | "proteinTargetG"
        | "mealSplit"
        | "splitScenario"
        | "weeklyBudgetRd"
        | "alcoholShopping"
        | "ladleCups"
      >
    >,
  ) => Promise<AppSettings>;
};
