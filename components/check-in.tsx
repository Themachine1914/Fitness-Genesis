"use client";

import { useState } from "react";
import { Label } from "./ui/label";

const ROWS = [
  { key: "mood" as const, label: "Ánimo", low: "Bajo", high: "Alto" },
  { key: "stress" as const, label: "Estrés", low: "Calma", high: "Alto" },
  { key: "hunger" as const, label: "Hambre", low: "Nada", high: "Mucha" },
];

export function Scale({
  label,
  value,
  onChange,
  low,
  high,
}: {
  label: string;
  value?: number | null;
  onChange: (v: number) => void;
  low?: string;
  high?: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <Label>{label} (1–5)</Label>
        {low && high ? (
          <p className="text-[11px] text-stone-500">
            {low} → {high}
          </p>
        ) : null}
      </div>
      <div className="mt-2 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={`h-11 flex-1 rounded-xl text-sm font-semibold ${
              value === n ? "bg-amber-400 text-stone-950" : "bg-white/8 text-stone-300"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CheckIn({
  date,
  mood,
  stress,
  hunger,
  onSaved,
}: {
  date: string;
  mood: number | null;
  stress: number | null;
  hunger: number | null;
  onSaved?: (next: { mood: number | null; stress: number | null; hunger: number | null }) => void;
}) {
  const [values, setValues] = useState({ mood, stress, hunger });
  const [status, setStatus] = useState("");
  const complete = values.mood != null && values.stress != null && values.hunger != null;

  async function setKey(key: "mood" | "stress" | "hunger", n: number) {
    const next = { ...values, [key]: n };
    setValues(next);
    const res = await fetch("/api/logs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, [key]: n }),
    });
    if (!res.ok) {
      setStatus("No se pudo guardar");
      return;
    }
    setStatus("Listo");
    onSaved?.(next);
  }

  return (
    <section className="rounded-3xl border border-amber-400/25 bg-amber-400/8 p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-300/90">10 segundos</p>
          <h2 className="font-medium">Check-in de hoy</h2>
        </div>
        {complete ? <span className="rounded-full bg-emerald-400/15 px-2 py-1 text-[11px] text-emerald-200">Hecho</span> : null}
      </div>
      <div className="space-y-3">
        {ROWS.map((row) => (
          <Scale
            key={row.key}
            label={row.label}
            low={row.low}
            high={row.high}
            value={values[row.key]}
            onChange={(n) => void setKey(row.key, n)}
          />
        ))}
      </div>
      {status ? <p className="mt-2 text-xs text-stone-400">{status}</p> : null}
    </section>
  );
}
