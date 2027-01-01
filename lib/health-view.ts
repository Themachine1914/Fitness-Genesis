/**
 * How each Apple Health metric is shown in the app: Spanish name, group,
 * unit, and whether a day adds its readings up (steps) or averages them (pulse).
 */
import type { HealthSample } from "./health-import";

export type MetricGroup = "actividad" | "corazon" | "cuerpo" | "sueno" | "otros";

type MetricDef = { label: string; group: MetricGroup; sum?: boolean; digits?: number };

export const METRICS: Record<string, MetricDef> = {
  step_count: { label: "Pasos", group: "actividad", sum: true },
  active_energy: { label: "Calorías activas", group: "actividad", sum: true },
  basal_energy_burned: { label: "Calorías en reposo", group: "actividad", sum: true },
  walking_running_distance: { label: "Distancia caminando y corriendo", group: "actividad", sum: true, digits: 1 },
  apple_exercise_time: { label: "Minutos de ejercicio", group: "actividad", sum: true },
  apple_stand_time: { label: "Minutos de pie", group: "actividad", sum: true },
  apple_stand_hour: { label: "Horas de pie", group: "actividad", sum: true },
  flights_climbed: { label: "Pisos subidos", group: "actividad", sum: true },
  walking_speed: { label: "Velocidad al caminar", group: "actividad", digits: 1 },
  walking_step_length: { label: "Largo del paso", group: "actividad", digits: 1 },
  physical_effort: { label: "Esfuerzo físico", group: "actividad", digits: 1 },
  resting_heart_rate: { label: "Pulso en reposo", group: "corazon" },
  heart_rate: { label: "Frecuencia cardíaca", group: "corazon" },
  heart_rate_variability: { label: "Variabilidad (HRV)", group: "corazon" },
  walking_heart_rate_average: { label: "Pulso caminando", group: "corazon" },
  vo2_max: { label: "VO₂ máx", group: "corazon", digits: 1 },
  cardio_recovery: { label: "Recuperación cardíaca", group: "corazon" },
  blood_oxygen_saturation: { label: "Oxígeno en sangre", group: "corazon", digits: 1 },
  respiratory_rate: { label: "Respiración", group: "corazon", digits: 1 },
  blood_pressure: { label: "Presión arterial", group: "corazon" },
  weight_body_mass: { label: "Peso", group: "cuerpo", digits: 1 },
  body_mass_index: { label: "Índice de masa corporal", group: "cuerpo", digits: 1 },
  body_fat_percentage: { label: "Grasa corporal", group: "cuerpo", digits: 1 },
  lean_body_mass: { label: "Masa magra", group: "cuerpo", digits: 1 },
  waist_circumference: { label: "Cintura", group: "cuerpo", digits: 1 },
  sleep_analysis: { label: "Sueño", group: "sueno", digits: 1 },
  apple_sleeping_wrist_temperature: { label: "Temperatura de la muñeca al dormir", group: "sueno", digits: 2 },
  breathing_disturbances: { label: "Alteraciones al respirar dormido", group: "sueno", digits: 1 },
  time_in_daylight: { label: "Tiempo a la luz del día", group: "otros", sum: true },
  environmental_audio_exposure: { label: "Ruido del ambiente", group: "otros" },
  headphone_audio_exposure: { label: "Volumen de audífonos", group: "otros" },
};

export const GROUPS: { id: MetricGroup; label: string }[] = [
  { id: "actividad", label: "Actividad" },
  { id: "corazon", label: "Corazón y presión" },
  { id: "cuerpo", label: "Cuerpo" },
  { id: "sueno", label: "Sueño" },
  { id: "otros", label: "Otros datos" },
];

export function metricDef(metric: string): MetricDef {
  return (
    METRICS[metric] ?? {
      label: metric.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()),
      group: "otros",
    }
  );
}

/** Units as people read them. */
export function niceUnit(metric: string, unit: string): string {
  const u = unit.toLowerCase();
  if (metric === "weight_body_mass" || metric === "lean_body_mass") return "lb";
  if (u === "kj" || u === "kcal") return "kcal";
  if (u === "count/min") return "lpm";
  if (u === "count") return "";
  if (u === "hr") return "h";
  if (u === "min") return "min";
  if (u === "%") return "%";
  if (u === "degc") return "°C";
  if (u === "degf") return "°F";
  if (u === "mmhg") return "mmHg";
  return unit;
}

/** Converts a reading to the unit shown (kg → lb, kJ → kcal). */
export function shownValue(s: Pick<HealthSample, "metric" | "unit" | "value">): number | undefined {
  if (s.value == null) return undefined;
  const u = s.unit.toLowerCase();
  if ((s.metric === "weight_body_mass" || s.metric === "lean_body_mass") && u === "kg") return s.value * 2.20462;
  if (u === "kj") return s.value / 4.184;
  // Some exports send fractions for percentages.
  if ((s.metric === "blood_oxygen_saturation" || s.metric === "body_fat_percentage") && s.value <= 1) return s.value * 100;
  return s.value;
}

export type MetricDay = { day: string; value: number | null };

export type MetricView = {
  metric: string;
  label: string;
  group: MetricGroup;
  unit: string;
  digits: number;
  series: MetricDay[];
  latest: { day: string; value: number | null; text?: string };
};

/** Groups samples by metric and day; cumulative metrics add up, the rest average. */
export function metricViews(samples: HealthSample[], days: string[]): MetricView[] {
  const byMetric = new Map<string, HealthSample[]>();
  for (const s of samples) {
    const list = byMetric.get(s.metric) ?? [];
    list.push(s);
    byMetric.set(s.metric, list);
  }
  const views: MetricView[] = [];
  for (const [metric, list] of byMetric) {
    const def = metricDef(metric);
    const unit = niceUnit(metric, list[0]?.unit ?? "");
    const series = days.map((day) => {
      const vals = list.filter((s) => s.day === day).map(shownValue).filter((v): v is number => v != null);
      if (!vals.length) return { day, value: null };
      if (def.sum) {
        // Same hour reported by iPhone and Watch: keep the larger one.
        const byStart = new Map<string, number>();
        for (const s of list.filter((x) => x.day === day)) {
          const v = shownValue(s);
          if (v != null) byStart.set(s.start, Math.max(byStart.get(s.start) ?? 0, v));
        }
        return { day, value: [...byStart.values()].reduce((a, b) => a + b, 0) };
      }
      if (metric === "sleep_analysis") return { day, value: Math.max(...vals) };
      return { day, value: vals.reduce((a, b) => a + b, 0) / vals.length };
    });
    const last = [...list].sort((a, b) => a.start.localeCompare(b.start)).at(-1)!;
    const lastDay = [...series].reverse().find((d) => d.value != null);
    let text: string | undefined;
    if (metric === "blood_pressure" && last.extra?.systolic != null) {
      text = `${Math.round(Number(last.extra.systolic))}/${Math.round(Number(last.extra.diastolic))}`;
    }
    views.push({
      metric,
      label: def.label,
      group: def.group,
      unit,
      digits: def.digits ?? 0,
      series,
      latest: { day: lastDay?.day ?? last.day, value: lastDay?.value ?? shownValue(last) ?? null, text },
    });
  }
  const order = Object.keys(METRICS);
  return views.sort((a, b) => {
    const ia = order.indexOf(a.metric);
    const ib = order.indexOf(b.metric);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.label.localeCompare(b.label);
  });
}
