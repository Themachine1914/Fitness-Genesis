"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MEAL_TYPES, PLAN, type MealType } from "@/lib/plan";
import { todayDate } from "@/lib/dates";
import {
  countChoices,
  formatCount,
  isHomeMeasure,
  LADLE_CHOICES,
  measurePlural,
  seenInUserMeasure,
  STANDARD_LADLE_CUPS,
  withPortions,
} from "@/lib/portions";
import type { Meal, MealEstimate, PlannedMeal } from "@/lib/types";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";

const DISCLAIMER =
  "Estimación aproximada (±20–30%). No sustituye etiquetas ni un dietista. Úsala para el diario, no como cifra médica.";

function isMealType(value: string | null): value is MealType {
  return Boolean(value && MEAL_TYPES.some((t) => t.id === value));
}

export function MealFlow() {
  const params = useSearchParams();
  const [date] = useState(todayDate());
  const [mealType, setMealType] = useState<MealType>(() => {
    const raw = params.get("tipo");
    return isMealType(raw) ? raw : "almuerzo";
  });
  const [preview, setPreview] = useState<string>("");
  const [estimate, setEstimate] = useState<MealEstimate | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [refined, setRefined] = useState<MealEstimate | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [planned, setPlanned] = useState<PlannedMeal[]>([]);
  const [targets, setTargets] = useState({ calorieTarget: 2200, proteinTargetG: 180 });
  const [hint, setHint] = useState("");
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [ladleCups, setLadleCups] = useState<number>(STANDARD_LADLE_CUPS);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/day-plan?date=${date}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled || d?.error) return;
        setMeals((d.meals as Meal[]) ?? []);
        setPlanned((d.planned as PlannedMeal[]) ?? []);
        setTargets({
          calorieTarget: d.calorieTarget ?? 2200,
          proteinTargetG: d.proteinTargetG ?? 180,
        });
      });
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && typeof d?.settings?.ladleCups === "number") setLadleCups(d.settings.ladleCups);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [date]);

  async function chooseLadle(cups: number) {
    setLadleCups(cups);
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ladleCups: cups }),
    }).catch(() => undefined);
  }

  async function estimatePhoto(dataUrl: string, extraHint?: string) {
    setBusy("Leyendo el plato…");
    const res = await fetch("/api/meals/estimate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: dataUrl, mealType, hint: extraHint || hint || undefined }),
    });
    setBusy("");
    if (!res.ok) {
      const d = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(d?.error || "No se pudo leer la foto con IA");
      setEstimate(null);
      return;
    }
    const d = (await res.json()) as { estimate: MealEstimate };
    setEstimate(d.estimate);
    setRefined(null);
    setCounts({});
  }

  async function onFile(file: File) {
    setError("");
    setSaved("");
    setEstimate(null);
    setRefined(null);
    setAnswers({});
    const dataUrl = await compressImage(file);
    setPreview(dataUrl);
    await estimatePhoto(dataUrl);
  }

  async function reestimate() {
    if (!preview) return;
    setError("");
    await estimatePhoto(preview, hint);
  }

  async function refine() {
    if (!estimate) return;
    setBusy("Ajustando con tus respuestas…");
    const res = await fetch("/api/meals/refine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estimate: withPortions(estimate, counts, ladleCups), answers, hint: hint || undefined }),
    });
    setBusy("");
    if (!res.ok) {
      const d = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(d?.error || "No se pudo ajustar con IA");
      return;
    }
    const d = (await res.json()) as { estimate: MealEstimate };
    setRefined(d.estimate);
  }

  async function save() {
    const meal = shown;
    if (!meal) return;
    setBusy("Guardando…");
    const res = await fetch("/api/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date,
        meal: { ...meal, answers, photoThumb: preview, usedAi: meal.usedAi },
      }),
    });
    setBusy("");
    if (!res.ok) {
      setError("No se pudo guardar la comida");
      return;
    }
    const d = (await res.json()) as { meal: Meal };
    setMeals((m) => [...m, d.meal]);
    setSaved("Comida guardada en el día.");
    setEstimate(null);
    setRefined(null);
    setPreview("");
    setAnswers({});
    setCounts({});
  }

  async function remove(id: string) {
    await fetch(`/api/meals?id=${id}`, { method: "DELETE" });
    setMeals((m) => m.filter((x) => x.id !== id));
  }

  const base = refined ?? estimate;
  // After the AI adjusts, its items already carry his portions; before that, apply the taps.
  const shown = base ? withPortions(base, refined ? {} : counts, ladleCups) : null;
  const usesLadle = Boolean(base?.items.some((it) => it.measure === "cucharón"));
  const questionsReady =
    estimate && estimate.questions.every((q) => answers[q.id]) && !refined;
  const plannedMeal = planned.find((p) => p.mealType === mealType);

  const totals = meals.reduce(
    (a, m) => {
      a.cal += m.calories;
      a.p += m.proteinG;
      a.na += m.sodiumMg;
      return a;
    },
    { cal: 0, p: 0, na: 0 },
  );

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs font-semibold text-amber-400/80">Reemplazo de MyFitnessPal</p>
        <h1 className="font-serif mt-2 text-3xl">Foto de comida</h1>
        <p className="mt-1 text-sm text-stone-400">{DISCLAIMER}</p>
      </header>

      <div className="rounded-3xl border border-white/8 bg-white/4 p-4">
        <p className="text-sm text-stone-300">Hoy vs. metas</p>
        <p className="mt-1 text-lg">
          {Math.round(totals.cal)} / {targets.calorieTarget} kcal · {Math.round(totals.p)} / {targets.proteinTargetG} g
          prot
        </p>
        <p className="text-sm text-stone-400">
          Sodio {Math.round(totals.na)} mg (meta {PLAN.sodiumTargetMg}, techo {PLAN.sodiumUpperMg})
        </p>
        {plannedMeal ? (
          <p className="mt-2 text-sm text-amber-100/90">
            Plan de {plannedMeal.mealType}: {plannedMeal.name} (~{plannedMeal.calories} kcal ·{" "}
            {Math.round(plannedMeal.proteinG)} g). La foto confirma lo real.
          </p>
        ) : null}
      </div>

      <div>
        <Label>Tipo de comida</Label>
        <div className="mt-2 flex flex-wrap gap-2">
          {MEAL_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMealType(t.id)}
              className={`rounded-full px-3 py-2 text-sm ${
                mealType === t.id ? "bg-amber-400 text-stone-950" : "bg-white/8 text-stone-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <label className="flex h-36 cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed border-amber-400/40 bg-amber-400/5 text-center">
        <span className="font-medium">Tomar o subir foto</span>
        <span className="mt-1 text-xs text-stone-500">Cámara trasera en el teléfono</span>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onFile(file);
          }}
        />
      </label>

      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="Comida" className="h-44 w-full rounded-3xl object-cover" />
      ) : null}

      <div>
        <Label htmlFor="hint">Pista o corrección (opcional)</Label>
        <Textarea
          id="hint"
          className="mt-2"
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          placeholder="Ej. son 2 guineos verdes, sin habichuelas, muslo con piel…"
        />
        {preview ? (
          <Button type="button" variant="secondary" className="mt-2 w-full" size="sm" disabled={Boolean(busy)} onClick={() => void reestimate()}>
            Volver a estimar con esta pista
          </Button>
        ) : null}
      </div>

      {busy ? <p className="text-sm text-amber-200">{busy}</p> : null}
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      {saved ? <p className="text-sm text-emerald-300">{saved}</p> : null}

      {estimate && !refined ? (
        <section className="space-y-3 rounded-3xl border border-white/8 bg-white/4 p-4">
          <h2 className="font-medium">¿Algo que la foto no deja ver?</h2>
          {estimate.questions.map((q) => (
            <div key={q.id}>
              <p className="mb-2 text-sm">{q.prompt}</p>
              <div className="flex flex-wrap gap-2">
                {q.options.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setAnswers((a) => ({ ...a, [q.id]: o.id }))}
                    className={`rounded-full px-3 py-2 text-sm ${
                      answers[q.id] === o.id ? "bg-amber-400 text-stone-950" : "bg-black/30 text-stone-200"
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <Button className="w-full" disabled={!questionsReady || Boolean(busy)} onClick={refine}>
            Ajustar con mis respuestas
          </Button>
        </section>
      ) : null}

      {shown ? (
        <section className="space-y-3 rounded-3xl border border-white/8 bg-white/4 p-4">
          <h2 className="font-medium">{shown.description}</h2>
          {shown.usedAi && shown.confidence != null ? (
            <p className="text-xs text-stone-500">IA · confianza {Math.round(shown.confidence * 100)}%</p>
          ) : null}
          <p className="text-2xl font-serif">
            {shown.calories} kcal · {Math.round(shown.proteinG)} g prot
          </p>
          <p className="text-sm font-semibold">
            {(() => {
              const kcalLeft = targets.calorieTarget - Math.round(totals.cal) - shown.calories;
              const protLeft = Math.max(0, Math.round(targets.proteinTargetG - totals.p - shown.proteinG));
              return kcalLeft >= 0
                ? `Con esta comida te quedan ${kcalLeft} kcal hoy y te faltan ${protLeft} g de proteína.`
                : `Con esta comida te pasas ${-kcalLeft} kcal de tu meta de hoy.`;
            })()}
          </p>
          {plannedMeal ? (
            <p className="text-sm text-stone-400">
              Plan {plannedMeal.calories} kcal · {Math.round(plannedMeal.proteinG)} g vs foto {shown.calories} kcal ·{" "}
              {Math.round(shown.proteinG)} g
            </p>
          ) : null}
          <p className={`text-sm ${shown.sodiumMg >= PLAN.sodiumTargetMg ? "text-amber-200" : "text-stone-400"}`}>
            C {Math.round(shown.carbsG)} · G {Math.round(shown.fatG)} · Na {Math.round(shown.sodiumMg)} mg
            {shown.sodiumMg >= PLAN.sodiumTargetMg ? " · sodio alto (HTN)" : ""}
          </p>
          {!refined && estimate?.items.some((it) => isHomeMeasure(it.measure)) ? (
            <div className="space-y-3 rounded-2xl bg-black/25 p-3">
              <p className="text-sm">¿Cuánto te serviste? Toca si no es lo que vio la foto.</p>
              {estimate.items.map((item, i) =>
                isHomeMeasure(item.measure) ? (
                  <div key={`pick-${item.name}-${i}`}>
                    <p className="mb-1 text-xs text-stone-400">
                      {item.name} · {measurePlural(item.measure)}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {countChoices(seenInUserMeasure(item, ladleCups)).map((n) => {
                        const active = (counts[i] ?? seenInUserMeasure(item, ladleCups)) === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setCounts((c) => ({ ...c, [i]: n }))}
                            className={`min-w-11 rounded-full px-3 py-2 text-sm ${
                              active ? "bg-amber-400 text-stone-950" : "bg-white/8 text-stone-200"
                            }`}
                          >
                            {formatCount(n)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null,
              )}
              {usesLadle ? (
                <div>
                  <p className="mb-1 text-xs text-stone-400">Mi cucharón (mídelo una vez con una taza)</p>
                  <div className="flex flex-wrap gap-2">
                    {LADLE_CHOICES.map((cups) => (
                      <button
                        key={cups}
                        type="button"
                        aria-pressed={ladleCups === cups}
                        onClick={() => void chooseLadle(cups)}
                        className={`rounded-full px-3 py-2 text-xs ${
                          ladleCups === cups ? "bg-amber-400 text-stone-950" : "bg-white/8 text-stone-300"
                        }`}
                      >
                        {formatCount(cups)} taza
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
          <ul className="space-y-1 text-sm">
            {shown.items.map((item, i) => (
              <li key={`${item.name}-${i}`} className="flex justify-between gap-3">
                <span>
                  {item.name}{" "}
                  <span className="text-stone-500">({item.portion})</span>
                </span>
                <span className="text-stone-300">{item.calories} kcal</span>
              </li>
            ))}
          </ul>
          {shown.assumptions.length ? (
            <ul className="list-disc space-y-1 pl-4 text-xs text-stone-500">
              {shown.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          ) : null}
          <Button className="w-full" onClick={save} disabled={Boolean(busy)}>
            Guardar en el día
          </Button>
        </section>
      ) : null}

      <section>
        <h2 className="mb-2 font-medium">Comidas de hoy</h2>
        {meals.length === 0 ? <p className="text-sm text-stone-500">Ninguna todavía.</p> : null}
        <ul className="space-y-2">
          {meals.map((m) => (
            <li key={m.id} className="flex items-center gap-3 rounded-2xl border border-white/8 bg-white/4 p-2">
              {m.photoThumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.photoThumb} alt="" className="h-14 w-14 rounded-xl object-cover" />
              ) : (
                <div className="h-14 w-14 rounded-xl bg-white/5" />
              )}
              <div className="min-w-0 flex-1">
                <p className="capitalize">{m.mealType}</p>
                <p className="truncate text-xs text-stone-400">
                  {m.calories} kcal · {Math.round(m.proteinG)} g · {m.description}
                </p>
              </div>
              <button type="button" className="text-xs text-rose-300" onClick={() => remove(m.id)}>
                Quitar
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

async function compressImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const max = 1024;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.72);
}
