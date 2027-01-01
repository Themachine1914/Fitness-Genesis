"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PLAN } from "@/lib/plan";
import { formatWorkoutLine, SPORTS, type SportId } from "@/lib/sports";
import type { Workout } from "@/lib/types";
import type { Badge, HoyToca, WeightProgress } from "@/lib/gamification";
import type { Goals } from "@/lib/goals";
import type { GeneratedDayPlan } from "@/lib/day-plans";
import type { MenuSuggestion } from "@/lib/menu";
import type { MealSplitPct } from "@/lib/plan";
import type { PlannedMeal } from "@/lib/types";
import { CheckIn } from "./check-in";
import { LinkButton } from "./ui/button";
import { f0, f1, TicketRow, WeightHero } from "./bascula";

const WeightChart = dynamic(() => import("./charts").then((m) => m.WeightChart), { ssr: false });
const BpChart = dynamic(() => import("./charts").then((m) => m.BpChart), { ssr: false });
const SleepChart = dynamic(() => import("./charts").then((m) => m.SleepChart), { ssr: false });
const HeartChart = dynamic(() => import("./charts").then((m) => m.HeartChart), { ssr: false });
const SessionsChart = dynamic(() => import("./charts").then((m) => m.SessionsChart), { ssr: false });

type Dashboard = {
  today: string;
  dayNumber: number;
  storage: string;
  todayLog: {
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
  meals: { id: string; mealType: string; calories: number; proteinG: number; photoThumb?: string }[];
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

export function DashboardView({ mode = "hoy" }: { mode?: "hoy" | "progreso" }) {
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
  const log = data.todayLog ?? {};

  if (mode === "progreso") {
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

  return (
    <div className="space-y-6">
      <p className="text-sm text-stone-500">
        {data.dayNumber >= 1
          ? `Día ${data.dayNumber} de ${data.goals.weeks * 7}, semana ${Math.min(data.goals.weeks, Math.ceil(data.dayNumber / 7))}`
          : `Tu plan empieza el ${shortDate(data.goals.startDate)}`}
      </p>

      <WeightHero
        currentLb={data.progress.currentLb}
        startLb={data.progress.startLb}
        goalLb={data.progress.goalLb}
        lostLb={data.progress.lostLb}
        remainingLb={data.progress.remainingLb}
      />

      <section>
        <h2 className="wide text-lg font-bold">Lectura de hoy</h2>
        <dl className="mt-1 text-[15px]">
          <TicketRow
            label="Presión"
            value={
              data.latestBp
                ? `${data.latestBp.systolic}/${data.latestBp.diastolic}${data.latestBp.date !== data.today ? ` (${data.latestBp.date.slice(8)}/${data.latestBp.date.slice(5, 7)})` : ""}`
                : "sin medir"
            }
            warn={data.latestBp != null && data.latestBp.flag !== "ok"}
          />
          <TicketRow
            label="Sueño"
            value={log.sleepHours != null ? `${f1(log.sleepHours)} h${log.bedtime ? `, te acostaste ${log.bedtime}` : ""}` : "—"}
          />
          <TicketRow label="Pasos" value={f0(log.steps)} />
          <TicketRow label="Calorías activas" value={log.activeCalories != null ? `${f0(log.activeCalories)} kcal` : "—"} />
          <TicketRow label="Pulso en reposo" value={log.restingHr != null ? `${log.restingHr} lpm` : "—"} />
          <TicketRow label="Variabilidad (HRV)" value={log.hrvMs != null ? `${log.hrvMs} ms` : "—"} />
        </dl>
        <Link href="/salud" className="mt-2 inline-block text-sm font-semibold underline underline-offset-4">
          Ver todos tus datos de Salud
        </Link>
      </section>
      {data.latestBp?.flag === "crisis" ? (
        <div className="rounded-3xl border border-rose-400/40 bg-rose-500/15 p-4">
          <p className="font-semibold text-rose-100">Consulta a tu médico</p>
          <p className="mt-1 text-sm text-rose-100/80">
            Lectura {data.latestBp.systolic}/{data.latestBp.diastolic} (≥180/120). Esto no es un diagnóstico; busca
            atención ahora.
          </p>
        </div>
      ) : data.latestBp?.flag === "high" ? (
        <div className="rounded-3xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">
          Presión {data.latestBp.systolic}/{data.latestBp.diastolic} (≥140/90). Toma tu medicación y coméntalo en la
          consulta.
        </div>
      ) : null}

      <HoyTocaCard
        plan={data.hoyToca}
        protein={data.nutrition.proteinG}
        proteinTarget={data.sportFocus.proteinTargetG}
        proteinLeft={data.proteinRemaining}
        kcal={data.nutrition.calories}
        calorieTarget={data.sportFocus.calorieTarget}
        kcalLeft={data.kcalRemaining}
        plannedKcal={data.plannedTotals.calories}
        suggestions={data.suggestions}
        chosenStyle={data.chosenStyle}
        planLabel={data.generatedPlans.find((p) => p.id === data.chosenStyle)?.label}
      />

      <TodayWorkouts
        date={data.today}
        workouts={data.todayWorkouts ?? []}
        weekDone={data.workoutsWeek.done}
        weekTarget={data.workoutsWeek.target}
        onChanged={() => void load().catch(() => undefined)}
      />

      <Card title="Hoy vs. metas">
        <p className="text-xs text-stone-500">
          Planificado ~{Math.round(data.plannedTotals.calories)} kcal, comido (foto) {Math.round(data.nutrition.calories)}{" "}
          kcal, meta {data.sportFocus.calorieTarget}.
        </p>
        <Meter label="Calorías (foto)" value={data.nutrition.calories} target={data.sportFocus.calorieTarget} unit="kcal" />
        <Meter label="Proteína (foto)" value={data.nutrition.proteinG} target={data.sportFocus.proteinTargetG} unit="g" />
        <Meter
          label="Sodio"
          value={data.nutrition.sodiumMg}
          target={PLAN.sodiumTargetMg}
          unit="mg"
          invert
          warnAt={PLAN.sodiumUpperMg}
        />
        {data.nutrition.usedManual ? (
          <p className="text-xs text-stone-500">Estás usando calorías/proteína manuales del registro.</p>
        ) : null}
        {!data.weekHasWaist ? (
          <p className="text-xs text-amber-200/80">Cintura: anótala una vez esta semana (pulgadas).</p>
        ) : null}
        <div className="flex gap-2 pt-1">
          <Link
            href="/menu"
            className="flex h-9 flex-1 items-center justify-center rounded-xl bg-amber-400 text-sm font-semibold text-stone-950"
          >
            Qué comer
          </Link>
          <Link
            href="/comida"
            className="flex h-9 flex-1 items-center justify-center rounded-xl border border-white/10 bg-white/8 text-sm font-semibold text-stone-100"
          >
            Foto
          </Link>
        </div>
        {data.meals.length ? (
          <ul className="space-y-2 pt-2">
            {data.meals.map((m) => (
              <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-black/20 p-2">
                {m.photoThumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.photoThumb} alt="" className="h-12 w-12 rounded-xl object-cover" />
                ) : (
                  <div className="h-12 w-12 rounded-xl bg-white/5" />
                )}
                <div className="min-w-0">
                  <p className="capitalize text-sm">{m.mealType}</p>
                  <p className="text-xs text-stone-400">
                    {m.calories} kcal, {Math.round(m.proteinG)} g prot
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-500">Todavía no hay comidas hoy. Una foto reemplaza a MyFitnessPal.</p>
        )}
      </Card>

      <CheckIn
        key={data.today}
        date={data.today}
        mood={data.checkin.mood}
        stress={data.checkin.stress}
        hunger={data.checkin.hunger}
        onSaved={(next) =>
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  checkin: { ...next, complete: next.mood != null && next.stress != null && next.hunger != null },
                }
              : prev,
          )
        }
      />

      <p className="text-center text-xs text-stone-600">
        Registro personal, no consejo médico. Fotos de comida = estimación aproximada.
        {data.storage === "json" ? " Datos locales (archivo)." : " Postgres conectado."}
      </p>

    </div>
  );
}

function TodayWorkouts({
  date,
  workouts,
  weekDone,
  weekTarget,
  onChanged,
}: {
  date: string;
  workouts: Workout[];
  weekDone: number;
  weekTarget: number;
  onChanged: () => void;
}) {
  const [dur, setDur] = useState(date === "2026-11-30" ? "26:10" : "");
  const [km, setKm] = useState(date === "2026-11-30" ? "2.19" : "");
  const [kcal, setKcal] = useState("");
  const [hr, setHr] = useState("");
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");

  async function saveWalk(preset?: { durationMin: string; distanceKm: string; start?: string }) {
    setBusy(preset ? "preset" : "save");
    setStatus("");
    const res = await fetch("/api/workouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date,
        sport: "walking",
        type: "Caminata al aire libre",
        durationMin: preset?.durationMin ?? dur,
        distanceKm: preset?.distanceKm ?? km,
        activeKcal: kcal || undefined,
        avgHr: hr || undefined,
        start: preset?.start,
      }),
    });
    setBusy("");
    if (!res.ok) {
      setStatus("No se pudo guardar la caminata");
      return;
    }
    setStatus("Caminata anotada");
    onChanged();
  }

  return (
    <section className="rounded-3xl border border-white/8 bg-white/4 p-4">
      <div className="flex items-end justify-between gap-2">
        <div>
          <p className="text-xs text-stone-500">Entrenamiento de hoy</p>
          <h2 className="font-serif text-2xl">{workouts.length ? `${workouts.length} sesión${workouts.length === 1 ? "" : "es"}` : "Sin sesión aún"}</h2>
        </div>
        <p className="text-sm text-stone-400">
          Semana {weekDone}/{weekTarget}
        </p>
      </div>
      <ul className="mt-3 space-y-2">
        {workouts.map((w) => (
          <li key={w.id} className="rounded-2xl bg-black/25 px-3 py-2 text-sm">
            <p className="font-medium">{formatWorkoutLine(w)}</p>
            {w.start ? (
              <p className="text-xs text-stone-500">
                {new Date(w.start).toLocaleTimeString("es-DO", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "America/Santo_Domingo",
                })}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-stone-500">Anotar caminata a mano (si el Watch no llegó). Acepta 26:10 y 2,19 km.</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <input
          className="h-11 rounded-xl border border-white/10 bg-black/25 px-3 text-sm"
          placeholder="Duración 26:10"
          value={dur}
          onChange={(e) => setDur(e.target.value)}
        />
        <input
          className="h-11 rounded-xl border border-white/10 bg-black/25 px-3 text-sm"
          placeholder="km 2.19"
          inputMode="decimal"
          value={km}
          onChange={(e) => setKm(e.target.value)}
        />
        <input
          className="h-11 rounded-xl border border-white/10 bg-black/25 px-3 text-sm"
          placeholder="kcal (opcional)"
          inputMode="numeric"
          value={kcal}
          onChange={(e) => setKcal(e.target.value)}
        />
        <input
          className="h-11 rounded-xl border border-white/10 bg-black/25 px-3 text-sm"
          placeholder="FC prom"
          inputMode="numeric"
          value={hr}
          onChange={(e) => setHr(e.target.value)}
        />
      </div>
      <div className="mt-2 flex flex-col gap-2">
        {date === "2026-11-30" ? (
          <button
            type="button"
            className="h-11 rounded-xl border border-amber-400/30 bg-amber-400/10 text-sm font-medium text-amber-100"
            disabled={Boolean(busy)}
            onClick={() =>
              void saveWalk({
                durationMin: "26:10",
                distanceKm: "2.19",
                start: "2026-11-30T07:08:00-04:00",
              })
            }
          >
            {busy === "preset" ? "Guardando…" : "Esta mañana: 26:10, 2.19 km"}
          </button>
        ) : null}
        <button
          type="button"
          className="h-11 rounded-xl bg-white/10 text-sm font-medium"
          disabled={Boolean(busy) || !dur}
          onClick={() => void saveWalk()}
        >
          {busy === "save" ? "Guardando…" : "Añadir caminata"}
        </button>
      </div>
      {status ? <p className="mt-2 text-sm text-emerald-300">{status}</p> : null}
      <LinkButton href="/registro" variant="ghost" size="sm" className="mt-2 px-0">
        Historial y otras sesiones
      </LinkButton>
    </section>
  );
}

export function HoyTocaCard({
  plan,
  protein,
  proteinTarget,
  proteinLeft,
  kcal,
  calorieTarget,
  kcalLeft,
  plannedKcal,
  suggestions,
  chosenStyle,
  planLabel,
}: {
  plan: HoyToca;
  protein: number;
  proteinTarget: number;
  proteinLeft: number;
  kcal: number;
  calorieTarget: number;
  kcalLeft: number;
  plannedKcal: number;
  suggestions: MenuSuggestion[];
  chosenStyle: string | null;
  planLabel?: string;
}) {
  const tag = plan.kind === "gym" ? "Fuerza" : plan.kind === "walk" ? "Movimiento" : "Descanso";
  const exercises = plan.exercises ?? [];
  return (
    <section className="panel overflow-hidden">
      <div className="border-b border-[var(--rim)] p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-[var(--muted)]">Hoy toca</p>
          <span className="rounded-full border-[1.5px] border-[var(--ink)] px-2.5 py-0.5 text-[13px] font-bold">{tag}</span>
        </div>
        <h2 className="font-serif mt-1 text-2xl leading-tight">{plan.title}</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {plan.window ? `${plan.window}, ` : null}
          {plan.hint}
        </p>
        {exercises.length ? (
          <ol className="mt-4 space-y-1.5 text-[15px]">
            {exercises.map((ex, i) => (
              <li key={i} className="flex justify-between gap-3 border-b border-dashed border-[var(--rim)] pb-1.5 last:border-0">
                <span className="min-w-0">
                  {ex.name}
                  {ex.note ? <span className="block text-[13px] text-[var(--muted)]">{ex.note}</span> : null}
                </span>
                <span className="wide shrink-0 font-semibold tabular-nums">{ex.dose}</span>
              </li>
            ))}
          </ol>
        ) : null}
        <div className="mt-4">
          <LinkButton href="/plan" size="sm">
            {plan.fromRoutine ? "Ver la semana" : "Armar mi rutina"}
          </LinkButton>
        </div>
      </div>
      <div className="p-5">
        <div className="grid grid-cols-2 gap-3">
          <div className="well p-3">
            <p className="text-sm text-[var(--muted)]">Proteína</p>
            <p className="font-serif text-xl tabular-nums">
              {Math.round(protein)} / {proteinTarget} g
            </p>
            <p className="text-[13px] text-[var(--muted)]">
              {proteinLeft > 0 ? `Faltan ${Math.round(proteinLeft)} g` : "Meta cubierta"}
            </p>
          </div>
          <div className="well p-3">
            <p className="text-sm text-[var(--muted)]">Calorías</p>
            <p className="font-serif text-xl tabular-nums">
              {Math.round(kcal).toLocaleString("es-DO")} / {calorieTarget.toLocaleString("es-DO")}
            </p>
            <p className="text-[13px] text-[var(--muted)]">
              {kcalLeft >= 0 ? `Quedan ${Math.round(kcalLeft)}` : `${Math.round(-kcalLeft)} de más`}, plan {Math.round(plannedKcal)}
            </p>
          </div>
        </div>
        {planLabel ? (
          <p className="mt-3 text-sm">
            Comida de hoy: {planLabel}
            {chosenStyle ? "." : ""}
          </p>
        ) : null}
        {suggestions.length ? (
          <ul className="mt-4 space-y-1.5 text-[15px]">
            {suggestions.map((s) => (
              <li key={s.group} className="flex justify-between gap-3">
                <span className="min-w-0">
                  <span className="text-[var(--muted)]">{s.label}: </span>
                  {s.item.name}
                </span>
                <span className="shrink-0 text-[13px] tabular-nums text-[var(--muted)]">
                  {s.item.calories} kcal, {Math.round(s.item.proteinG)} g
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-3">
          <LinkButton href="/menu" variant="default" size="sm">
            {suggestions.length ? "Escoger del menú" : "Qué comer hoy"}
          </LinkButton>
          <LinkButton href="/comida" size="sm">
            Subir foto del plato
          </LinkButton>
        </div>
      </div>
    </section>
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

function Meter({
  label,
  value,
  target,
  unit,
  invert,
  warnAt,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  invert?: boolean;
  warnAt?: number;
}) {
  const pct = Math.min(100, Math.round((value / target) * 100));
  const over = invert ? value > target : value > target * 1.08;
  const bar = invert && warnAt && value >= warnAt ? "bg-rose-400" : over ? "bg-amber-400" : "bg-emerald-400/90";
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="text-stone-300">{label}</span>
        <span className="text-stone-100">
          {Math.round(value)} / {target} {unit}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-black/40">
        <div className={`h-full ${bar}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function shortDate(iso: string) {
  return `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
}
