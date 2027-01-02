"use client";

import { useCallback, useEffect, useState } from "react";
import { formatWorkoutLine } from "@/lib/sports";
import { GROUPS, type MetricView } from "@/lib/health-view";
import type { Workout } from "@/lib/types";
import { f0, f1 } from "./bascula";
import { SyncPhone } from "./sync-phone";

type Data = { today: string; lastSync: string | null; days: string[]; metrics: MetricView[]; workouts: Workout[] };

function fmt(v: number | null, digits: number) {
  if (v == null) return "—";
  return digits ? f1(Math.round(v * 10 ** digits) / 10 ** digits) : f0(v);
}

/** 14 days as a thin line; today's dot is red like the needle. */
function Spark({ series }: { series: { value: number | null }[] }) {
  const vals = series.map((d) => d.value).filter((v): v is number => v != null);
  if (vals.length < 2) return <span className="block h-7 w-24" aria-hidden />;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const w = 96;
  const h = 28;
  const step = w / Math.max(1, series.length - 1);
  const pts = series
    .map((d, i) => (d.value == null ? null : `${(i * step).toFixed(1)},${(h - 3 - ((d.value - min) / span) * (h - 6)).toFixed(1)}`))
    .filter(Boolean) as string[];
  const lastIdx = series.map((d) => d.value).lastIndexOf(series.filter((d) => d.value != null).at(-1)?.value ?? null);
  const last = series[lastIdx]?.value;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-7 w-24" aria-hidden>
      <polyline points={pts.join(" ")} fill="none" stroke="var(--area)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      {last != null ? (
        <circle cx={lastIdx * step} cy={h - 3 - ((last - min) / span) * (h - 6)} r="2.8" fill="var(--needle)" />
      ) : null}
    </svg>
  );
}

function MetricRow({ m, today }: { m: MetricView; today: string }) {
  const value = m.latest.text ?? fmt(m.latest.value, m.digits);
  const when = m.latest.day === today ? "hoy" : `${m.latest.day.slice(8)}/${m.latest.day.slice(5, 7)}`;
  const vals = m.series.map((d) => d.value).filter((v): v is number => v != null);
  const avg = vals.length > 1 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  return (
    <li className="flex items-center gap-3 border-b border-dashed border-[#1E2A2433] py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate">{m.label}</p>
        <p className="text-[13px] text-stone-500">
          {when}
          {avg != null && !m.latest.text ? `, promedio ${fmt(avg, m.digits)}` : ""}
        </p>
      </div>
      <Spark series={m.series} />
      <p className="wide w-24 text-right tabular-nums font-semibold">
        {value}
        {m.unit && !m.latest.text ? <span className="ml-1 text-xs font-normal text-stone-500">{m.unit}</span> : null}
      </p>
    </li>
  );
}

export function SaludView() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(
    () =>
      fetch("/api/health/days?days=14")
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: Data) => {
          setData(d);
          setError("");
        })
        .catch(() => setError("No se pudieron cargar tus datos de Salud. Recarga la página.")),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  if (error && !data) return <p className="text-rose-300">{error}</p>;
  if (!data) return <p className="text-stone-500">Leyendo tus datos de Salud…</p>;

  const sync = data.lastSync
    ? new Date(data.lastSync).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
    : null;

  return (
    <div className="space-y-7">
      <header>
        <h1 className="font-serif text-[2rem] leading-tight">Salud</h1>
        <p className="mt-1 text-sm text-stone-500">
          {sync ? `Lo que mandó tu iPhone. Última lectura: ${sync}. La línea son los últimos 14 días.` : "Todavía no llegan datos de Salud. Revisa la conexión con Health Auto Export."}
        </p>
      </header>

      <SyncPhone onArrive={load} />

      {GROUPS.map((g) => {
        const list = data.metrics.filter((m) => m.group === g.id);
        if (!list.length) return null;
        return (
          <section key={g.id} className={g.id === "actividad" ? "area-ejercicio" : undefined}>
            <h2 className="wide text-lg font-bold text-[var(--area)]">{g.label}</h2>
            <ul className="mt-1 text-[15px]">
              {list.map((m) => (
                <MetricRow key={m.metric} m={m} today={data.today} />
              ))}
            </ul>
          </section>
        );
      })}

      <section className="area-ejercicio">
        <h2 className="wide text-lg font-bold text-[var(--area)]">Entrenos de esta semana</h2>
        {data.workouts.length ? (
          <ul className="mt-1 text-[15px]">
            {data.workouts.map((w) => (
              <li key={w.id} className="border-b border-dashed border-[#1E2A2433] py-3">
                <p>{formatWorkoutLine(w)}</p>
                <p className="text-[13px] text-stone-500">
                  {new Date(`${w.date}T12:00:00`).toLocaleDateString("es-DO", { weekday: "long", day: "numeric", month: "short" })}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-stone-500">
            Ninguno en los últimos 7 días. Cuando el reloj guarde uno, llega con la automatización de entrenamientos.
          </p>
        )}
      </section>
    </div>
  );
}
