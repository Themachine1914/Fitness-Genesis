"use client";

import { useState } from "react";
import { MEAL_TYPES } from "@/lib/plan";
import { formatScale, rescaleMeal } from "@/lib/meals";
import type { Meal } from "@/lib/types";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const CHOICES = [0.5, 1, 1.5, 2, 3, 4];

/** One logged meal: tap Editar to change how much of each thing (3 beers, half the plate) or delete it. */
export function MealRow({
  meal,
  onChange,
  onDelete,
}: {
  meal: Meal;
  onChange: (meal: Meal) => void;
  onDelete: (id: string) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [scales, setScales] = useState<number[]>(() => meal.items.map((i) => i.scale ?? 1));
  const [custom, setCustom] = useState<Record<number, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const preview = rescaleMeal(meal, scales);
  const changed = scales.some((s, i) => s !== (meal.items[i]?.scale ?? 1));
  const label = MEAL_TYPES.find((t) => t.id === meal.mealType)?.label ?? meal.mealType;

  async function save() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/meals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: meal.id, date: meal.date, scales }),
    });
    const d = (await res.json().catch(() => null)) as { meal?: Meal; error?: string } | null;
    setBusy(false);
    if (!res.ok || !d?.meal) {
      setError(d?.error || "No se pudo guardar el cambio.");
      return;
    }
    onChange(d.meal);
    setOpen(false);
  }

  function setAt(i: number, v: number) {
    setScales((list) => list.map((s, j) => (j === i ? v : s)));
  }

  return (
    <li className="panel overflow-hidden">
      <div className="flex items-center gap-3 p-2 pr-3">
        {meal.photoThumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={meal.photoThumb} alt="" className="h-14 w-14 rounded-xl object-cover" />
        ) : (
          <div className="well grid h-14 w-14 place-items-center text-[13px] font-bold text-[var(--muted)]">
            {meal.calories}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{label}</p>
          <p className="truncate text-[13px] text-[var(--muted)]">
            {meal.calories} kcal, {Math.round(meal.proteinG)} g proteína, {meal.description}
          </p>
        </div>
        <Button variant="secondary" size="sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? "Cerrar" : "Editar"}
        </Button>
      </div>

      {open ? (
        <div className="space-y-4 border-t border-dashed border-[var(--rim)] p-4">
          {meal.items.map((item, i) => (
            <fieldset key={i}>
              <legend className="mb-1 text-[15px] font-semibold">{item.name}</legend>
              <p className="mb-2 text-[13px] text-[var(--muted)]">
                Anotaste {item.basePortion ?? item.portion}. ¿Cuánto fue de verdad?
              </p>
              <div className="flex flex-wrap gap-2">
                {CHOICES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="chip"
                    aria-pressed={scales[i] === c && custom[i] == null}
                    onClick={() => {
                      setCustom((m) => {
                        const next = { ...m };
                        delete next[i];
                        return next;
                      });
                      setAt(i, c);
                    }}
                  >
                    {c === 1 ? "Igual" : c === 0.5 ? "La mitad" : `${formatScale(c)} veces`}
                  </button>
                ))}
                <Input
                  className="h-10 w-24 text-sm"
                  inputMode="decimal"
                  aria-label={`Otra cantidad de ${item.name}`}
                  placeholder="Otra"
                  value={custom[i] ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setCustom((m) => ({ ...m, [i]: raw }));
                    const n = Number(raw.replace(",", "."));
                    if (n > 0 && n <= 20) setAt(i, n);
                  }}
                />
              </div>
            </fieldset>
          ))}

          <p className="well p-3 text-sm">
            Queda en {preview.calories} kcal y {Math.round(preview.proteinG)} g de proteína
            {changed ? ` (antes ${meal.calories} kcal)` : ""}.
          </p>
          {error ? <p className="text-sm text-[var(--needle)]">{error}</p> : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={save} disabled={!changed || busy}>
              {busy ? "Guardando…" : "Guardar cambio"}
            </Button>
            {confirmDelete ? (
              <>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await onDelete(meal.id);
                    setBusy(false);
                  }}
                >
                  Sí, borrar
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                  No
                </Button>
              </>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                Borrar esta comida
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </li>
  );
}
