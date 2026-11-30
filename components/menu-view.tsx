"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { similarSwaps, SPLIT_SCENARIOS, type GeneratedDayPlan, type ScaledMeal, type SplitScenarioId } from "@/lib/day-plans";
import { alcoholNightAllowed, MENU_GROUPS, type MenuGroupId, type MenuItem } from "@/lib/menu";
import { todayDate } from "@/lib/dates";
import type { MealSplitPct } from "@/lib/plan";
import type { Meal, MenuPref, PlannedMeal } from "@/lib/types";
import { Button } from "./ui/button";

type Catalog = {
  notes: { general: string; alcohol: string };
  groups: { id: MenuGroupId; label: string; mealType: string }[];
  items: MenuItem[];
};

type DaySnap = {
  date: string;
  calorieTarget: number;
  defaultCalorieTarget: number;
  proteinTargetG: number;
  split: MealSplitPct;
  splitScenario: SplitScenarioId;
  budgets: Record<string, number>;
  generated: GeneratedDayPlan[];
  chosenStyle: string | null;
  planned: PlannedMeal[];
  meals: Meal[];
  plannedTotals: { calories: number; proteinG: number };
  eatenTotals: { calories: number; proteinG: number };
  prefs: Record<string, MenuPref>;
};

export function MenuView() {
  const router = useRouter();
  const date = todayDate();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [day, setDay] = useState<DaySnap | null>(null);
  const [kcalDraft, setKcalDraft] = useState("");
  const [group, setGroup] = useState<MenuGroupId>("bebidas");
  const [swapFor, setSwapFor] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch(`/api/day-plan?date=${date}`), fetch("/api/menu")])
      .then(async ([dayRes, menuRes]) => {
        if (dayRes.status === 401 || menuRes.status === 401) {
          router.replace("/login");
          return;
        }
        if (dayRes.ok) {
          const snap = (await dayRes.json()) as DaySnap;
          if (!cancelled) {
            setDay(snap);
            setKcalDraft(String(snap.calorieTarget));
          }
        }
        if (menuRes.ok) {
          const cat = (await menuRes.json()) as Catalog;
          if (!cancelled) setCatalog(cat);
        }
      })
      .catch(() => {
        if (!cancelled) setStatus("No se pudo cargar el menú.");
      });
    return () => {
      cancelled = true;
    };
  }, [date, router]);

  async function saveKcal() {
    const n = Number(kcalDraft);
    if (!Number.isFinite(n) || n < 800) return;
    setBusy("kcal");
    const res = await fetch("/api/day-plan", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, calorieTarget: n }),
    });
    setBusy("");
    if (!res.ok) return;
    const snap = (await res.json()) as DaySnap;
    setDay(snap);
    setKcalDraft(String(snap.calorieTarget));
  }

  async function saveScenario(splitScenario: SplitScenarioId) {
    setBusy(splitScenario);
    const res = await fetch("/api/day-plan", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, calorieTarget: day ? Number(kcalDraft) || day.calorieTarget : undefined, splitScenario }),
    });
    setBusy("");
    if (!res.ok) return;
    const snap = (await res.json()) as DaySnap;
    setDay(snap);
    setKcalDraft(String(snap.calorieTarget));
  }

  async function elegirDia(style: string) {
    setBusy(style);
    setStatus("");
    const res = await fetch("/api/day-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, style }),
    });
    setBusy("");
    if (!res.ok) {
      setStatus("No se pudo guardar el día");
      return;
    }
    setDay((await res.json()) as DaySnap);
    setSwapFor(null);
    setStatus("Día anotado. Cuando comas, sube la foto.");
  }

  async function swapTo(menuItemId: string) {
    setBusy(menuItemId);
    const res = await fetch("/api/day-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, swap: { menuItemId } }),
    });
    setBusy("");
    if (!res.ok) return;
    setDay((await res.json()) as DaySnap);
    setSwapFor(null);
  }

  async function elegirExtra(item: MenuItem) {
    setBusy(item.id);
    const res = await fetch("/api/plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, menuItemId: item.id }),
    });
    setBusy("");
    if (!res.ok) return;
    const d = (await res.json()) as { plan: PlannedMeal };
    setDay((prev) => {
      if (!prev) return prev;
      const keep =
        d.plan.mealType === "otro" ? prev.planned : prev.planned.filter((p) => p.mealType !== d.plan.mealType);
      const planned = [...keep, d.plan];
      return {
        ...prev,
        planned,
        plannedTotals: planned.reduce(
          (a, p) => ({ calories: a.calories + p.calories, proteinG: a.proteinG + p.proteinG }),
          { calories: 0, proteinG: 0 },
        ),
      };
    });
  }

  if (!catalog || !day) return <p className="text-stone-400">Armando el menú del día…</p>;

  const extras = catalog.items.filter((i) => i.group === group);
  const alcoholOk = alcoholNightAllowed(date);
  const eatenByType = new Map(day.meals.map((m) => [m.mealType, m]));
  const chosen = day.generated.find((p) => p.id === day.chosenStyle);

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400/80">Nacional · casa lun/jue</p>
        <h1 className="font-serif mt-2 text-3xl">Qué comer y beber</h1>
        <p className="mt-1 text-sm text-stone-400">{catalog.notes.general}</p>
        <Link href="/compras" className="mt-2 inline-block text-sm text-amber-300">
          Lista de compras →
        </Link>
      </header>

      <section className="rounded-3xl border border-white/8 bg-white/4 p-4">
        <label className="text-[11px] uppercase tracking-wide text-stone-500">kcal de hoy</label>
        <div className="mt-2 flex items-center gap-2">
          <input
            className="h-12 w-28 rounded-2xl border border-white/10 bg-black/25 px-3 text-center text-lg"
            inputMode="numeric"
            value={kcalDraft}
            onChange={(e) => setKcalDraft(e.target.value)}
            onBlur={() => void saveKcal()}
          />
          <p className="text-sm text-stone-400">
            prellenado {day.defaultCalorieTarget} · prot {day.proteinTargetG} g
          </p>
        </div>
        <p className="mt-3 text-[11px] uppercase tracking-wide text-stone-500">Reparto de kcal</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {(Object.values(SPLIT_SCENARIOS) as (typeof SPLIT_SCENARIOS)[SplitScenarioId][]).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => void saveScenario(s.id)}
              className={`rounded-2xl px-2 py-2 text-[11px] leading-tight ${
                day.splitScenario === s.id ? "bg-amber-400 text-stone-950" : "bg-black/30 text-stone-300"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-stone-500">{SPLIT_SCENARIOS[day.splitScenario]?.hint}</p>
        <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
          {(["desayuno", "almuerzo", "cena", "merienda"] as const).map((k) => (
            <div key={k} className="rounded-2xl bg-black/25 px-1 py-2">
              <p className="capitalize text-stone-500">{k === "merienda" ? "merienda" : k}</p>
              <p className="font-serif text-lg">{day.split[k]}%</p>
              <p className="text-stone-400">{day.budgets[k] ? `~${day.budgets[k]}` : "—"}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-white/8 bg-white/4 p-4">
        <p className="text-[11px] uppercase tracking-wide text-stone-500">Hoy: plan vs foto vs meta</p>
        <p className="font-serif mt-1 text-xl">
          {Math.round(day.plannedTotals.calories)} plan · {Math.round(day.eatenTotals.calories)} foto · {day.calorieTarget}{" "}
          kcal
        </p>
        <p className="text-sm text-stone-400">
          Proteína {Math.round(day.plannedTotals.proteinG)} / {Math.round(day.eatenTotals.proteinG)} / {day.proteinTargetG} g
          · todo aprox.
        </p>
      </section>

      {day.planned.filter((p) => p.mealType !== "otro").length ? (
        <section className="space-y-3">
          <div>
            <h2 className="font-medium">Tu día {chosen ? `· ${chosen.label}` : ""}</h2>
            <p className="text-xs text-stone-500">Puedes cambiar una comida por otra de kcal parecidas.</p>
          </div>
          {day.planned
            .filter((p) => p.mealType !== "otro")
            .map((p) => {
              const eaten = eatenByType.get(p.mealType);
              const open = swapFor === p.id;
              const swaps = open
                ? similarSwaps(
                    {
                      group: p.mealType === "merienda" ? "merienda" : (p.mealType as ScaledMeal["group"]),
                      menuItemId: p.menuItemId,
                      calories: p.calories,
                    },
                    day.prefs,
                  )
                : [];
              return (
                <article key={p.id} className="rounded-3xl border border-white/8 bg-white/4 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-stone-500">{p.mealType}</p>
                      <h3 className="font-medium leading-snug">{p.name}</h3>
                    </div>
                    <SodiumTag low={Boolean(p.lowSodium)} />
                  </div>
                  <p className="mt-1 text-sm text-stone-400">{p.portion}</p>
                  <p className="mt-2 text-sm">
                    ~{p.calories} kcal · {Math.round(p.proteinG)} g prot <span className="text-stone-500">aprox.</span>
                  </p>
                  {eaten ? (
                    <p className="mt-1 text-sm text-emerald-200">
                      Foto: {eaten.calories} kcal · {Math.round(eaten.proteinG)} g (plan {p.calories})
                    </p>
                  ) : null}
                  <div className="mt-3 flex gap-2">
                    <Link
                      href={`/comida?tipo=${p.mealType}`}
                      className="flex h-10 flex-1 items-center justify-center rounded-xl bg-amber-400 text-sm font-semibold text-stone-950"
                    >
                      Ya comí → subir foto
                    </Link>
                    <button
                      type="button"
                      className="rounded-xl border border-white/10 bg-white/8 px-3 text-sm"
                      onClick={() => setSwapFor(open ? null : p.id)}
                    >
                      Cambiar
                    </button>
                  </div>
                  {open ? (
                    <ul className="mt-3 space-y-2">
                      {swaps.length ? (
                        swaps.map((s) => (
                          <li key={s.menuItemId} className="flex items-center justify-between gap-2 rounded-2xl bg-black/25 px-3 py-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm">{s.name}</p>
                              <p className="text-xs text-stone-500">
                                ~{s.calories} kcal · {Math.round(s.proteinG)} g
                                {s.lowSodium ? " · baja sal" : ""}
                              </p>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              disabled={busy === s.menuItemId}
                              onClick={() => void swapTo(s.menuItemId)}
                            >
                              Usar
                            </Button>
                          </li>
                        ))
                      ) : (
                        <p className="text-xs text-stone-500">No hay otra opción tan cercana en kcal.</p>
                      )}
                    </ul>
                  ) : null}
                </article>
              );
            })}
        </section>
      ) : null}

      <section className="space-y-3">
        <div>
          <h2 className="font-medium">Tres planes listos</h2>
          <p className="text-xs text-stone-500">
            Porciones escaladas al kcal de hoy. Proteína primero. Un toque y queda el día.
          </p>
        </div>
        {day.generated.map((plan) => (
          <article
            key={plan.id}
            className={`rounded-3xl border p-4 ${
              day.chosenStyle === plan.id ? "border-amber-400/40 bg-amber-400/10" : "border-white/8 bg-white/4"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif text-2xl">{plan.label}</h3>
                <p className="text-sm text-stone-400">{plan.hint}</p>
              </div>
              <p className="text-right text-sm">
                {plan.calories}/{day.calorieTarget} kcal
                <br />
                <span className="text-stone-400">
                  {Math.round(plan.proteinG)}/{day.proteinTargetG} g
                </span>
              </p>
            </div>
            <ul className="mt-3 space-y-2">
              {plan.meals.map((m) => (
                <li key={m.menuItemId} className="rounded-2xl bg-black/20 px-3 py-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm">
                      <span className="text-stone-500">{m.label}: </span>
                      {m.name}
                    </p>
                    <SodiumTag low={m.lowSodium} />
                  </div>
                  <p className="text-xs text-stone-500">{m.portion}</p>
                  <p className="text-xs text-stone-400">
                    ~{m.calories} kcal · {Math.round(m.proteinG)} g prot aprox.
                  </p>
                </li>
              ))}
            </ul>
            <Button
              type="button"
              className="mt-3 w-full"
              disabled={Boolean(busy)}
              onClick={() => void elegirDia(plan.id)}
            >
              {busy === plan.id ? "Guardando…" : "Elegir este día"}
            </Button>
          </article>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Bebidas, alcohol (opcional) y comer fuera</h2>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {MENU_GROUPS.filter((g) => g.mealType === "otro").map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroup(g.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs ${
                group === g.id ? "bg-amber-400 text-stone-950" : "bg-black/30 text-stone-300"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        {group === "alcohol" ? (
          <p className={`rounded-2xl px-3 py-2 text-sm ${alcoholOk ? "bg-amber-400/10 text-amber-100" : "bg-rose-500/15 text-rose-100"}`}>
            {catalog.notes.alcohol} {alcoholOk ? "Hoy sí puedes (máx. 2)." : "Hoy no: noche de descanso (dom/mar/jue)."}
          </p>
        ) : null}

        {extras.map((item) => (
          <article key={item.id} className="rounded-3xl border border-white/8 bg-white/4 p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-medium leading-snug">{item.name}</h3>
              <SodiumTag low={item.lowSodium} />
            </div>
            <p className="mt-1 text-sm text-stone-400">{item.portion}</p>
            <p className="mt-2 text-sm text-stone-200">
              ~{item.calories} kcal · {Math.round(item.proteinG)} g prot
              {item.carbsG != null ? ` · ${item.carbsG} g carbs` : ""}
              <span className="text-stone-500"> aprox.</span>
            </p>
            {item.notes ? <p className="mt-1 text-xs text-stone-500">{item.notes}</p> : null}
            <Button type="button" className="mt-3 w-full" size="sm" onClick={() => void elegirExtra(item)}>
              Elegir
            </Button>
          </article>
        ))}
      </section>

      {status ? <p className="text-sm text-emerald-300">{status}</p> : null}
    </div>
  );
}

function SodiumTag({ low }: { low: boolean }) {
  return low ? (
    <span className="shrink-0 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
      Baja sal
    </span>
  ) : (
    <span className="shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] text-amber-100">Cuidado sodio</span>
  );
}
