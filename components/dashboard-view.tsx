"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PLAN } from "@/lib/plan";
import { SPORTS, type SportId } from "@/lib/sports";
import { BpChart, WeightChart } from "./charts";

type Dashboard = {
  today: string;
  dayNumber: number;
  storage: string;
  nutrition: {
    calories: number;
    proteinG: number;
    sodiumMg: number;
    usedManual: boolean;
  };
  meals: { id: string; mealType: string; calories: number; proteinG: number; photoThumb?: string }[];
  streak: number;
  neverFail: { ok: boolean; missedYesterday: boolean };
  sportFocus: { sport: SportId; label: string; weeklySessionTarget: number };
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
};

export function DashboardView() {
  const router = useRouter();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [savingFocus, setSavingFocus] = useState(false);

  useEffect(() => {
    fetch("/api/dashboard")
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        if (!res.ok) throw new Error("No se pudo cargar");
        setData((await res.json()) as Dashboard);
      })
      .catch(() => setError("No se pudo cargar el tablero."));
  }, [router]);

  async function changeFocus(sport: SportId, weeklySessionTarget?: number) {
    setSavingFocus(true);
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sportFocus: sport, weeklySessionTarget }),
    });
    setSavingFocus(false);
    if (!res.ok) return;
    const dash = await fetch("/api/dashboard");
    if (dash.ok) setData((await dash.json()) as Dashboard);
  }

  if (error) return <p className="text-rose-300">{error}</p>;
  if (!data) return <p className="text-stone-400">Cargando tu día…</p>;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400/80">
          Día {data.dayNumber} de {PLAN.weeks * 7} · foco {data.sportFocus.label}
        </p>
        <h1 className="font-serif mt-2 text-[2rem] leading-tight">Hola, Genesis</h1>
        <p className="mt-1 text-sm text-stone-400">
          {PLAN.startWeightLb} → {PLAN.goalWeightLb} lb · {PLAN.calorieTarget} kcal · {PLAN.proteinTargetG} g proteína
        </p>
      </header>

      <Card title="Deporte activo">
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
      </Card>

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

      <section className="grid grid-cols-2 gap-3">
        <Stat label="Racha" value={`${data.streak}d`} hint="Nunca fallar dos veces" warn={!data.neverFail.ok} />
        <Stat
          label="Sesiones sem."
          value={`${data.workoutsWeek.done}/${data.workoutsWeek.target}`}
          hint={`${data.workoutsWeek.focusDone} de ${data.sportFocus.label}`}
        />
        <Stat
          label="Sueño 7d"
          value={data.sleep.avg != null ? `${data.sleep.avg.toFixed(1)} h` : "—"}
          hint={data.sleep.n ? `${data.sleep.n} noches` : "Sin datos"}
        />
        <Stat label="Alcohol sem." value={`${data.alcohol}`} hint="bebidas esta semana" />
      </section>

      <Card title="Hoy vs. metas">
        <Meter label="Calorías" value={data.nutrition.calories} target={PLAN.calorieTarget} unit="kcal" />
        <Meter label="Proteína" value={data.nutrition.proteinG} target={PLAN.proteinTargetG} unit="g" invert={false} />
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
        <div className="flex gap-2 pt-1">
          <Link
            href="/comida"
            className="flex h-9 flex-1 items-center justify-center rounded-xl bg-amber-400 text-sm font-semibold text-stone-950"
          >
            Foto de comida
          </Link>
          <Link
            href="/registro"
            className="flex h-9 flex-1 items-center justify-center rounded-xl border border-white/10 bg-white/8 text-sm font-semibold text-stone-100"
          >
            Registrar día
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
                    {m.calories} kcal · {Math.round(m.proteinG)} g prot
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-500">Todavía no hay comidas hoy. Una foto reemplaza a MyFitnessPal.</p>
        )}
      </Card>

      <Card title="Peso vs. meta y ritmo saludable">
        <p className="mb-3 text-xs text-stone-500">
          La meta de 250 lb en 12 semanas es agresiva (~3.3 lb/sem). Las líneas verdes marcan 1–1.5 lb/sem.
        </p>
        <WeightChart data={data.weightSeries} />
      </Card>

      <Card title="Presión (mañana)">
        <p className="mb-3 text-xs text-stone-500">Referencias 130/80 (ámbar) y 140/90 (rojo).</p>
        <BpChart data={data.bpSeries} />
      </Card>

      <p className="text-center text-[11px] text-stone-600">
        Registro personal, no consejo médico. Fotos de comida = estimación aproximada.
        {data.storage === "json" ? " Datos locales (archivo)." : " Postgres conectado."}
      </p>
    </div>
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
      <p className="text-[11px] uppercase tracking-wide text-stone-500">{label}</p>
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
