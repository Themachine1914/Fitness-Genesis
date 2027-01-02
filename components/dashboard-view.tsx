"use client";

import type { ReactNode } from "react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PLAN } from "@/lib/plan";
import { SPORTS, type SportId } from "@/lib/sports";
import type { Workout } from "@/lib/types";
import type { Badge, HoyToca, WeightProgress } from "@/lib/gamification";
import type { Goals } from "@/lib/goals";
import type { GeneratedDayPlan } from "@/lib/day-plans";
import type { MenuSuggestion } from "@/lib/menu";
import type { MealSplitPct } from "@/lib/plan";
import type { PlannedMeal } from "@/lib/types";

const WeightChart = dynamic(() => import("./charts").then((m) => m.WeightChart), { ssr: false });
const BpChart = dynamic(() => import("./charts").then((m) => m.BpChart), { ssr: false });
const SleepChart = dynamic(() => import("./charts").then((m) => m.SleepChart), { ssr: false });
const HeartChart = dynamic(() => import("./charts").then((m) => m.HeartChart), { ssr: false });
const SessionsChart = dynamic(() => import("./charts").then((m) => m.SessionsChart), { ssr: false });

/** What GET /api/dashboard returns (used by Hoy and Progreso). */
export type Dashboard = {
  today: string;
  dayNumber: number;
  storage: string;
  todayLog: {
    weightLb?: number;
    steps?: number;
    activeCalories?: number;
    restingHr?: number;
    hrvMs?: number;
    sleepHours?: number;
    bedtime?: string;
  } | null;
  nutrition: {
    calories: number;
    proteinG: number;
    sodiumMg: number;
    usedManual: boolean;
  };
  meals: { id: string; mealType: string; description: string; calories: number; proteinG: number; photoThumb?: string }[];
  streak: number;
  complianceStreak: number;
  neverFail: { ok: boolean; missedYesterday: boolean };
  sportFocus: {
    sport: SportId;
    label: string;
    weeklySessionTarget: number;
    calorieTarget: number;
    proteinTargetG: number;
    defaultCalorieTarget: number;
    mealSplit: MealSplitPct;
  };
  chosenStyle: string | null;
  generatedPlans: GeneratedDayPlan[];
  planned: PlannedMeal[];
  plannedTotals: { calories: number; proteinG: number };
  suggestions: MenuSuggestion[];
  todayWorkouts: Workout[];
  workoutsWeek: { done: number; target: number; focusDone: number };
  sleep: { avg: number | null; n: number };
  alcohol: number;
  latestBp: {
    date: string;
    systolic: number;
    diastolic: number;
    pulse: number | null;
    flag: "ok" | "high" | "crisis";
  } | null;
  weightSeries: { date: string; weight: number | null; goal: number; pace1: number; pace15: number }[];
  bpSeries: { date: string; systolic: number | null; diastolic: number | null }[];
  sleepSeries: { date: string; sleep: number | null; target: number }[];
  heartSeries: { date: string; restingHr: number | null; hrvMs: number | null }[];
  weeklySessions: { label: string; sessions: number; target: number }[];
  progress: WeightProgress;
  goals: Goals;
  hoyToca: HoyToca;
  kcalRemaining: number;
  proteinRemaining: number;
  weekHasWaist: boolean;
  checkin: { mood: number | null; stress: number | null; hunger: number | null; complete: boolean };
  badges: Badge[];
};

/** Progreso: the weeks so far. Today's screen is in hoy-view.tsx. */
export function DashboardView() {
  const router = useRouter();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [savingFocus, setSavingFocus] = useState(false);

  async function load() {
    const res = await fetch("/api/dashboard");
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    if (!res.ok) throw new Error("No se pudo cargar");
    setData((await res.json()) as Dashboard);
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/dashboard")
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        if (!res.ok) throw new Error("No se pudo cargar");
        const json = (await res.json()) as Dashboard;
        if (!cancelled) setData(json);
      })
      .catch(() => {
        if (!cancelled) setError("No se pudo cargar el tablero.");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function changeFocus(
    sport: SportId,
    weeklySessionTarget?: number,
    calorieTarget?: number,
    proteinTargetG?: number,
    mealSplit?: MealSplitPct,
  ) {
    setSavingFocus(true);
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sportFocus: sport, weeklySessionTarget, calorieTarget, proteinTargetG, mealSplit }),
    });
    setSavingFocus(false);
    if (!res.ok) return;
    await load().catch(() => undefined);
  }

  if (error) return <p className="text-rose-300">{error}</p>;
  if (!data) return <p className="text-stone-400">Cargando tu día…</p>;

  const earned = data.badges.filter((b) => b.earned).length;

  return (
      <div className="space-y-6">
      <header>
        <h1 className="font-serif text-[2rem] leading-tight">Progreso</h1>
        <p className="mt-1 text-sm text-stone-500">
          {Math.round(data.goals.startWeightLb)} a {Math.round(data.goals.goalWeightLb)} lb en {data.goals.weeks} semanas, del{" "}
          {shortDate(data.goals.startDate)} al {shortDate(data.goals.endDate)}.
        </p>
      </header>
      <ProgressCard progress={data.progress} />

      <section className="grid grid-cols-2 gap-3">
        <Stat
          label="Racha"
          value={`${data.complianceStreak}d`}
          hint={data.neverFail.ok ? "Cumpliendo (log + gym)" : "Nunca fallar dos veces"}
          warn={!data.neverFail.ok}
        />
        <Stat
          label="Sesiones sem."
          value={`${data.workoutsWeek.done}/${data.workoutsWeek.target}`}
          hint={`${data.workoutsWeek.focusDone} foco, caminata cuenta`}
        />
        <Stat
          label="Sueño 7d"
          value={data.sleep.avg != null ? `${data.sleep.avg.toFixed(1)} h` : "—"}
          hint={data.sleep.n ? `${data.sleep.n} noches, meta ${PLAN.sleepTargetHours} h` : "Sin datos"}
        />
        <Stat label="Bebidas sem." value={`${data.alcohol}`} hint="por noche, esta semana" />
      </section>

      <Card title="Peso vs. meta y ritmo saludable">
        <p className="mb-3 text-xs text-stone-500">
          Línea blanca = 250 lb. Verdes = 1–1.5 lb/sem (ritmo más seguro que ~3.3 lb/sem).
        </p>
        <WeightChart data={data.weightSeries} />
      </Card>

      <Card title="Presión de la mañana">
        <p className="mb-3 text-xs text-stone-500">
          Bandas ámbar 130/80 y rojas 140/90. Toma tu medicación aunque la curva baje.
        </p>
        <BpChart data={data.bpSeries} />
      </Card>

      <Card title="Sueño vs. 7 horas">
        <p className="mb-3 text-xs text-stone-500">
          Menos de 6 h varios días sube el hambre y la presión. La zona verde es ≥7 h.
        </p>
        <SleepChart data={data.sleepSeries} />
      </Card>

      <Card title="FC en reposo y HRV">
        <p className="mb-3 text-xs text-stone-500">
          FC reposo a la baja y HRV al alza = mejor recuperación. El atajo de Salud las manda juntas.
        </p>
        <HeartChart data={data.heartSeries} />
      </Card>

      <Card title="Sesiones por semana">
        <p className="mb-3 text-xs text-stone-500">Meta 3/3. Lun / Mié / Vie gym; el resto caminata o descanso.</p>
        <SessionsChart data={data.weeklySessions} />
      </Card>

      <Card title={`Medallas: ${earned}/${data.badges.length}`}>
        <p className="text-xs text-stone-500">Semanas 3/3, cada 5 lb y rachas de 7 días.</p>
        <div className="grid grid-cols-3 gap-2">
          {data.badges.map((b) => (
            <div
              key={b.id}
              className={`rounded-2xl px-2 py-3 text-center ${
                b.earned ? "border border-amber-400/30 bg-amber-400/12" : "border border-white/6 bg-black/20 opacity-55"
              }`}
            >
              <p className="text-lg leading-none">{b.emoji}</p>
              <p className="mt-1 text-xs font-semibold leading-tight">{b.title}</p>
              <p className="mt-0.5 text-xs text-stone-500">{b.hint}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Ajustes del plan">
        <p className="text-xs text-stone-500">
          El coach lee este foco en /api/summary y adapta el plan si lo cambias.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {SPORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={savingFocus}
              onClick={() => void changeFocus(s.id)}
              className={`rounded-full px-3 py-1.5 text-xs ${
                data.sportFocus.sport === s.id ? "bg-amber-400 text-stone-950" : "bg-black/30 text-stone-300"
              }`}
            >
              {s.short}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-stone-300">
          Sesiones/semana
          <input
            className="h-10 w-16 rounded-xl border border-white/10 bg-black/25 px-2 text-center"
            inputMode="numeric"
            defaultValue={data.sportFocus.weeklySessionTarget}
            key={data.sportFocus.weeklySessionTarget}
            onBlur={(e) => {
              const n = Number(e.target.value);
              if (n > 0) void changeFocus(data.sportFocus.sport, n);
            }}
          />
        </label>
        <div className="flex flex-wrap gap-3 text-sm text-stone-300">
          <label className="flex items-center gap-2">
            kcal/día
            <input
              className="h-10 w-20 rounded-xl border border-white/10 bg-black/25 px-2 text-center"
              inputMode="numeric"
              defaultValue={data.sportFocus.calorieTarget}
              key={`kcal-${data.sportFocus.calorieTarget}`}
              onBlur={(e) => {
                const n = Number(e.target.value);
                if (n > 800) void changeFocus(data.sportFocus.sport, undefined, n);
              }}
            />
          </label>
          <label className="flex items-center gap-2">
            prot g
            <input
              className="h-10 w-16 rounded-xl border border-white/10 bg-black/25 px-2 text-center"
              inputMode="numeric"
              defaultValue={data.sportFocus.proteinTargetG}
              key={`p-${data.sportFocus.proteinTargetG}`}
              onBlur={(e) => {
                const n = Number(e.target.value);
                if (n > 40) void changeFocus(data.sportFocus.sport, undefined, undefined, n);
              }}
            />
          </label>
        </div>
        <p className="text-xs text-stone-500">Reparto del día (%). El almuerzo es el más grande.</p>
        <div className="grid grid-cols-4 gap-2 text-center text-xs text-stone-300">
          {(
            [
              ["desayuno", "Des."],
              ["almuerzo", "Alm."],
              ["cena", "Cena"],
              ["merienda", "Mer."],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="space-y-1">
              {label}
              <input
                className="h-10 w-full rounded-xl border border-white/10 bg-black/25 text-center"
                inputMode="numeric"
                defaultValue={(data.sportFocus.mealSplit ?? { desayuno: 25, almuerzo: 40, cena: 25, merienda: 10 })[key]}
                key={`${key}-${(data.sportFocus.mealSplit ?? { desayuno: 25, almuerzo: 40, cena: 25, merienda: 10 })[key]}`}
                onBlur={(e) => {
                  const n = Number(e.target.value);
                  if (n >= 5) {
                    void changeFocus(data.sportFocus.sport, undefined, undefined, undefined, {
                      ...data.sportFocus.mealSplit,
                      [key]: n,
                    });
                  }
                }}
              />
            </label>
          ))}
        </div>
      </Card>

      <p className="text-center text-xs text-stone-600">
        Registro personal, no consejo médico. Fotos de comida = estimación aproximada.
        {data.storage === "json" ? " Datos locales (archivo)." : " Postgres conectado."}
      </p>

      </div>
  );
}

function ProgressCard({ progress }: { progress: WeightProgress }) {
  const current = progress.currentLb ?? progress.startLb;
  return (
    <section className="rounded-3xl border border-white/8 bg-white/4 p-4">
      <div className="mb-2 flex items-end justify-between">
        <div>
          <p className="text-xs text-stone-500">Camino a 250 lb</p>
          <p className="font-serif text-2xl">{current} lb</p>
        </div>
        <p className="text-sm text-stone-400">
          {progress.lostLb > 0 ? `−${progress.lostLb} lb` : "Aún en el arranque"}, {progress.pct}%
        </p>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-black/40">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400"
          style={{ width: `${progress.pct}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-stone-500">
        {progress.startLb} → {progress.goalLb} lb, quedan {progress.remainingLb} lb
      </p>
    </section>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-white/8 bg-white/4 p-4">
      <h2 className="mb-3 font-medium">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Stat({
  label,
  value,
  hint,
  warn,
}: {
  label: string;
  value: string;
  hint: string;
  warn?: boolean;
}) {
  return (
    <div className={`rounded-3xl border p-4 ${warn ? "border-rose-400/40 bg-rose-500/10" : "border-white/8 bg-white/4"}`}>
      <p className="text-xs text-stone-500">{label}</p>
      <p className="font-serif mt-1 text-2xl">{value}</p>
      <p className="mt-1 text-xs text-stone-500">{hint}</p>
    </div>
  );
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function shortDate(iso: string) {
  return `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
}
