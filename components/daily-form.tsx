"use client";

import { useEffect, useState } from "react";
import { PLAN } from "@/lib/plan";
import { todayDate } from "@/lib/dates";
import { SPORTS, formatWorkoutLine, sportHas, type SportId } from "@/lib/sports";
import type { DailyLog, Workout } from "@/lib/types";
import { Scale } from "./check-in";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";

const empty = (date: string): DailyLog => ({ date, updatedAt: "" });

export function DailyForm() {
  const [date, setDate] = useState(todayDate());
  const [log, setLog] = useState<DailyLog>(empty(todayDate()));
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [woSport, setWoSport] = useState<SportId>("walking");
  const [woMin, setWoMin] = useState("26:10");
  const [woKcal, setWoKcal] = useState("");
  const [woHr, setWoHr] = useState("");
  const [woRpe, setWoRpe] = useState("");
  const [woDist, setWoDist] = useState("");
  const [woPace, setWoPace] = useState("");
  const [woSpeed, setWoSpeed] = useState("");
  const [woLaps, setWoLaps] = useState("");
  const [woIndoor, setWoIndoor] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`/api/logs?date=${date}`).then((r) => r.json()),
      fetch(`/api/workouts?from=${date}&to=${date}`).then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ]).then(([logRes, woRes, setRes]) => {
      if (cancelled) return;
      setLog((logRes.log as DailyLog | null) ?? empty(date));
      setWorkouts((woRes.workouts as Workout[]) ?? []);
      const focus = setRes?.settings?.sportFocus as SportId | undefined;
      if (focus) setWoSport(focus);
    });
    return () => {
      cancelled = true;
    };
  }, [date]);

  function set<K extends keyof DailyLog>(key: K, value: DailyLog[K]) {
    setLog((prev) => ({ ...prev, date, [key]: value }));
  }

  async function save() {
    setSaving(true);
    setError("");
    setStatus("");
    const res = await fetch("/api/logs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...log, date }),
    });
    setSaving(false);
    if (!res.ok) {
      setError("No se pudo guardar");
      return;
    }
    setStatus("Guardado");
  }

  async function addWorkout() {
    const res = await fetch("/api/workouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date,
        sport: woSport,
        type: SPORTS.find((s) => s.id === woSport)?.label ?? woSport,
        durationMin: woMin || undefined,
        avgHr: woHr || undefined,
        rpe: Number(woRpe) || undefined,
        distanceKm: woDist || undefined,
        activeKcal: woKcal || undefined,
        paceMinPerKm: Number(woPace) || undefined,
        speedKmh: Number(woSpeed) || undefined,
        laps: Number(woLaps) || undefined,
        indoor: sportHas(woSport, "indoor") ? woIndoor : undefined,
      }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { workout: Workout };
    setWorkouts((w) => [...w, data.workout]);
    setWoHr("");
    setWoRpe("");
    setWoDist("");
    setWoKcal("");
    setWoPace("");
    setWoSpeed("");
    setWoLaps("");
  }

  async function removeWorkout(id: string) {
    await fetch(`/api/workouts?id=${id}`, { method: "DELETE" });
    setWorkouts((w) => w.filter((x) => x.id !== id));
  }

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400/80">Registro diario</p>
        <h1 className="font-serif mt-2 text-3xl">Cómo vas hoy</h1>
        <p className="mt-1 text-sm text-stone-400">
          Lo que no entre por el Apple Watch, lo anotas aquí. Cintura: una vez por semana.
        </p>
      </header>

      <Label htmlFor="date">Fecha</Label>
      <Input id="date" type="date" value={date} min={PLAN.startDate} max={PLAN.endDate} onChange={(e) => setDate(e.target.value)} />

      <section className="rounded-3xl border border-amber-400/20 bg-amber-400/8 p-4 space-y-3">
        <h2 className="font-medium">Check-in (10 s)</h2>
        <Scale label="Ánimo" low="Bajo" high="Alto" value={log.mood} onChange={(v) => set("mood", v)} />
        <Scale label="Estrés" low="Calma" high="Alto" value={log.stress} onChange={(v) => set("stress", v)} />
        <Scale label="Hambre" low="Nada" high="Mucha" value={log.hunger} onChange={(v) => set("hunger", v)} />
      </section>

      <h2 className="font-medium">Presión de la mañana</h2>
      <fieldset className="grid grid-cols-2 gap-3">
        <Field label="Sistólica" value={log.bpSystolic} onChange={(v) => set("bpSystolic", v)} />
        <Field label="Diastólica" value={log.bpDiastolic} onChange={(v) => set("bpDiastolic", v)} />
        <Field label="Pulso" value={log.pulse} onChange={(v) => set("pulse", v)} />
        <Field label="FC reposo" value={log.restingHr} onChange={(v) => set("restingHr", v)} />
        <Field label="HRV (ms)" value={log.hrvMs} onChange={(v) => set("hrvMs", v)} step="0.1" />
        <Field label="Sueño (h)" value={log.sleepHours} onChange={(v) => set("sleepHours", v)} step="0.1" />
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="bedtime">Hora de acostarte</Label>
        <Input
          id="bedtime"
          type="time"
          value={log.bedtime ?? ""}
          onChange={(e) => set("bedtime", e.target.value || undefined)}
        />
      </div>

      <h2 className="font-medium">Cuerpo y hábitos</h2>
      <fieldset className="grid grid-cols-2 gap-3">
        <Field label="Peso (lb)" value={log.weightLb} onChange={(v) => set("weightLb", v)} step="0.1" />
        <Field label="Cintura (in)" value={log.waistIn} onChange={(v) => set("waistIn", v)} step="0.1" />
        <Field label="Pasos" value={log.steps} onChange={(v) => set("steps", v)} />
        <Field label="Cal. activas" value={log.activeCalories} onChange={(v) => set("activeCalories", v)} />
        <Field label="Bebidas anoche" value={log.alcoholDrinks} onChange={(v) => set("alcoholDrinks", v)} step="0.5" />
        <Field label="kcal manuales" value={log.caloriesManual} onChange={(v) => set("caloriesManual", v)} />
        <Field label="Proteína g man." value={log.proteinManualG} onChange={(v) => set("proteinManualG", v)} />
      </fieldset>
      <p className="text-xs text-stone-500">
        Cintura: una vez por semana. kcal/proteína manuales solo si quieres sobrescribir las fotos de comida.
      </p>

      <div>
        <Label htmlFor="notes">Notas</Label>
        <Textarea
          id="notes"
          className="mt-2"
          value={log.notes ?? ""}
          onChange={(e) => set("notes", e.target.value)}
          placeholder="Medicación, cómo te sentiste, qué comiste si no hay foto…"
        />
      </div>

      <section className="rounded-3xl border border-white/8 bg-white/4 p-4">
        <h2 className="font-medium">Sesión</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {workouts.length === 0 ? <li className="text-stone-500">Ninguna este día.</li> : null}
          {workouts.map((w) => (
            <li key={w.id} className="flex items-center justify-between gap-2 rounded-2xl bg-black/25 px-3 py-2">
              <span>{formatWorkoutLine(w)}</span>
              <button type="button" className="text-xs text-rose-300" onClick={() => removeWorkout(w.id)}>
                Quitar
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {SPORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setWoSport(s.id);
                if (s.id !== "cycling") setWoIndoor(false);
              }}
              className={`rounded-full px-3 py-1.5 text-xs ${
                woSport === s.id ? "bg-amber-400 text-stone-950" : "bg-black/30 text-stone-300"
              }`}
            >
              {s.short}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Input value={woMin} onChange={(e) => setWoMin(e.target.value)} placeholder="Duración 26:10" />
          <Input value={woHr} onChange={(e) => setWoHr(e.target.value)} placeholder="FC prom" inputMode="numeric" />
          {sportHas(woSport, "distance") ? (
            <Input value={woDist} onChange={(e) => setWoDist(e.target.value)} placeholder="km 2,19" inputMode="decimal" />
          ) : null}
          <Input value={woKcal} onChange={(e) => setWoKcal(e.target.value)} placeholder="kcal activas" inputMode="numeric" />
          {sportHas(woSport, "pace") ? (
            <Input
              value={woPace}
              onChange={(e) => setWoPace(e.target.value)}
              placeholder="Ritmo min/km"
              inputMode="decimal"
            />
          ) : null}
          {sportHas(woSport, "speed") ? (
            <Input
              value={woSpeed}
              onChange={(e) => setWoSpeed(e.target.value)}
              placeholder="km/h"
              inputMode="decimal"
            />
          ) : null}
          {sportHas(woSport, "laps") ? (
            <Input value={woLaps} onChange={(e) => setWoLaps(e.target.value)} placeholder="Vueltas" inputMode="numeric" />
          ) : null}
          <Input value={woRpe} onChange={(e) => setWoRpe(e.target.value)} placeholder="RPE 1–10" inputMode="numeric" />
        </div>
        {sportHas(woSport, "indoor") ? (
          <label className="mt-3 flex items-center gap-2 text-sm text-stone-300">
            <input type="checkbox" checked={woIndoor} onChange={(e) => setWoIndoor(e.target.checked)} />
            Rodillo / trainer indoor
          </label>
        ) : null}
        <Button type="button" variant="secondary" className="mt-3 w-full" size="sm" onClick={addWorkout}>
          Añadir sesión
        </Button>
      </section>

      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      {status ? <p className="text-sm text-emerald-300">{status}</p> : null}
      <Button className="w-full" onClick={save} disabled={saving}>
        {saving ? "Guardando…" : "Guardar día"}
      </Button>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  step,
}: {
  label: string;
  value?: number;
  onChange: (v: number | undefined) => void;
  step?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        inputMode="decimal"
        step={step}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
      />
    </div>
  );
}

