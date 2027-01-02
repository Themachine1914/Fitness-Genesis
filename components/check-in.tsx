"use client";

import { useState } from "react";
import { AreaPanel } from "./area";
import { Button } from "./ui/button";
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
        <Label>{label}</Label>
        {low && high ? (
          <p className="text-[13px] text-[var(--muted)]">
            1 {low.toLowerCase()}, 5 {high.toLowerCase()}
          </p>
        ) : null}
      </div>
      <div className="mt-2 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${label} ${n} de 5`}
            aria-pressed={value === n}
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
}: {
  date: string;
  mood: number | null;
  stress: number | null;
  hunger: number | null;
}) {
  const [values, setValues] = useState({ mood, stress, hunger });
  const [error, setError] = useState("");
  const complete = values.mood != null && values.stress != null && values.hunger != null;
  // Folded only when it was already done on arrival, so it never closes under his finger.
  const [open, setOpen] = useState(!complete);

  async function setKey(key: "mood" | "stress" | "hunger", n: number) {
    const before = values[key];
    setValues((v) => ({ ...v, [key]: n }));
    setError("");
    const ok = await fetch("/api/logs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, [key]: n }),
    }).then(
      (res) => res.ok,
      () => false,
    );
    if (!ok) {
      setValues((v) => ({ ...v, [key]: before }));
      setError("No se guardó. Tócalo otra vez.");
    }
  }

  return (
    <AreaPanel
      area="salud"
      icon="animo"
      title="Cómo te sientes"
      aside={
        complete ? (
          <Button variant="secondary" size="sm" className="h-11" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? "Listo" : "Cambiar"}
          </Button>
        ) : null
      }
    >
      {open ? (
        <div className="space-y-4">
          {ROWS.map((row) => (
            <Scale key={row.key} label={row.label} low={row.low} high={row.high} value={values[row.key]} onChange={(n) => void setKey(row.key, n)} />
          ))}
        </div>
      ) : (
        <p className="text-[15px]">
          Ánimo {values.mood}, estrés {values.stress}, hambre {values.hunger}
        </p>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-[var(--needle)]">
          {error}
        </p>
      ) : null}
    </AreaPanel>
  );
}
