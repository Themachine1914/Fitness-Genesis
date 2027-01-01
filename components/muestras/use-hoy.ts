"use client";

import { useEffect, useState } from "react";

/** The slice of /api/dashboard and /api/health/latest the "Hoy" samples use. */
export type HoyData = {
  today: string;
  dayNumber: number;
  todayLog: {
    weightLb?: number;
    steps?: number;
    activeCalories?: number;
    restingHr?: number;
    hrvMs?: number;
    sleepHours?: number;
    bedtime?: string;
  } | null;
  nutrition: { calories: number; proteinG: number; carbsG: number; fatG: number; sodiumMg: number };
  meals: { id: string; mealType: string; description: string; calories: number; proteinG: number; sodiumMg: number }[];
  sportFocus: { label: string; weeklySessionTarget: number; calorieTarget: number; proteinTargetG: number };
  workoutsWeek: { done: number; target: number };
  todayWorkouts: { id: string; type: string; durationMin?: number; avgHr?: number; activeKcal?: number }[];
  sleep: { avg: number | null; n: number };
  latestBp: { date: string; systolic: number; diastolic: number; flag: "ok" | "high" | "crisis" } | null;
  weightSeries: { date: string; weight: number | null }[];
  progress: { startLb: number; goalLb: number; currentLb: number | null; lostLb: number; remainingLb: number; pct: number };
  hoyToca: { kind: string; title: string; hint: string; window?: string };
  kcalRemaining: number;
  proteinRemaining: number;
  streak: number;
  health: {
    lastSync: string | null;
    metrics: { metric: string; value: number | null; unit: string; day: string; extra: Record<string, unknown> | null }[];
  };
};

export function useHoy() {
  const [data, setData] = useState<HoyData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/dashboard").then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))),
      fetch("/api/health/latest")
        .then((r) => (r.ok ? r.json() : { lastSync: null, metrics: [] }))
        .catch(() => ({ lastSync: null, metrics: [] })),
    ])
      .then(([dash, health]) => {
        if (!cancelled) setData({ ...dash, health });
      })
      .catch(() => {
        if (!cancelled) setError("No se pudieron cargar tus datos. Revisa la conexión y recarga.");
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return { data, error };
}

export function metric(data: HoyData, name: string) {
  return data.health.metrics.find((m) => m.metric === name);
}

const nf = new Intl.NumberFormat("es-DO", { maximumFractionDigits: 1 });
export const fmt = (n: number | null | undefined, digits = 0) =>
  n == null ? "—" : new Intl.NumberFormat("es-DO", { maximumFractionDigits: digits }).format(n);
export const fmt1 = (n: number | null | undefined) => (n == null ? "—" : nf.format(n));

/** Week of the 12-week plan, 1–12. */
export const planWeek = (dayNumber: number) => Math.min(12, Math.max(1, Math.ceil(dayNumber / 7)));

export const MEAL_LABEL: Record<string, string> = {
  desayuno: "Desayuno",
  almuerzo: "Almuerzo",
  merienda: "Merienda",
  cena: "Cena",
  otro: "Otro",
};
