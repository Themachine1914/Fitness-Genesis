"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@/lib/products";
import type { ShoppingList } from "@/lib/shopping";
import { Button } from "./ui/button";

type Budget = { budgetRd: number | null; remainingRd: number | null; over: boolean };

type Snap = {
  list: ShoppingList;
  bought: string[];
  budget: Budget;
  weeklyBudgetRd: number | null;
  alcoholShopping: string[];
  alcoholOptions: Product[];
  splitScenario: string;
};

function rd(n: number) {
  return `RD$ ${Math.round(n).toLocaleString("es-DO")}`;
}

export function ComprasView() {
  const router = useRouter();
  const [weeks, setWeeks] = useState<1 | 2>(1);
  const [snap, setSnap] = useState<Snap | null>(null);
  const [budgetDraft, setBudgetDraft] = useState("");
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/compras?weeks=${weeks}`)
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        if (!res.ok) throw new Error("fail");
        const data = (await res.json()) as Snap;
        if (!cancelled) {
          setSnap(data);
          setBudgetDraft(data.weeklyBudgetRd != null ? String(data.weeklyBudgetRd) : "");
        }
      })
      .catch(() => {
        if (!cancelled) setStatus("No se pudo armar la lista.");
      });
    return () => {
      cancelled = true;
    };
  }, [weeks, router]);

  async function patch(body: Record<string, unknown>) {
    setBusy("save");
    const res = await fetch("/api/compras", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weeks, ...body }),
    });
    setBusy("");
    if (!res.ok) {
      setStatus("No se pudo guardar.");
      return;
    }
    const data = (await res.json()) as Snap;
    setSnap(data);
    setBudgetDraft(data.weeklyBudgetRd != null ? String(data.weeklyBudgetRd) : "");
  }

  async function saveBudget() {
    const n = budgetDraft.trim() === "" ? null : Number(budgetDraft);
    await patch({ weeklyBudgetRd: n });
  }

  if (!snap) return <p className="text-stone-400">Armando la lista de Nacional…</p>;

  const bought = new Set(snap.bought);
  const remaining = snap.list.items.filter((i) => !bought.has(i.productId)).length;
  const { list, budget } = snap;

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400/80">Nacional · precios aprox.</p>
        <h1 className="font-serif mt-2 text-3xl">Lista de compras</h1>
        <p className="mt-1 text-sm text-stone-400">
          Del menú rotativo ({list.from.slice(5)} → {list.to.slice(5)}). Plan criollo de cada día, o el que elegiste.
        </p>
      </header>

      <section className="rounded-3xl border border-white/8 bg-white/4 p-4">
        <p className="text-[11px] uppercase tracking-wide text-stone-500">Periodo</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {([1, 2] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWeeks(w)}
              className={`rounded-2xl px-3 py-3 text-sm font-medium ${
                weeks === w ? "bg-amber-400 text-stone-950" : "bg-black/30 text-stone-300"
              }`}
            >
              {w} {w === 1 ? "semana" : "semanas"}
            </button>
          ))}
        </div>
        <label className="mt-4 block text-[11px] uppercase tracking-wide text-stone-500">Presupuesto semanal (RD$)</label>
        <div className="mt-2 flex items-center gap-2">
          <input
            className="h-12 flex-1 rounded-2xl border border-white/10 bg-black/25 px-3 text-lg"
            inputMode="numeric"
            placeholder="ej. 4500"
            value={budgetDraft}
            onChange={(e) => setBudgetDraft(e.target.value)}
            onBlur={() => void saveBudget()}
          />
          <Button type="button" size="sm" disabled={busy === "save"} onClick={() => void saveBudget()}>
            Guardar
          </Button>
        </div>
        <p className="mt-3 font-serif text-2xl">{rd(list.totalRd)}</p>
        <p className="text-sm text-stone-400">
          comida {rd(list.foodTotalRd)}
          {list.alcoholTotalRd ? ` · alcohol ${rd(list.alcoholTotalRd)}` : ""} · {remaining} pendientes
        </p>
        {budget.budgetRd != null && budget.remainingRd != null ? (
          <p className={`mt-2 text-sm ${budget.over ? "text-rose-200" : "text-emerald-200"}`}>
            Presupuesto {weeks === 2 ? "de 2 semanas" : "de la semana"} {rd(budget.budgetRd)}:{" "}
            {budget.over
              ? `te pasas por ${rd(Math.abs(budget.remainingRd))}`
              : `quedan ${rd(budget.remainingRd)}`}
          </p>
        ) : (
          <p className="mt-2 text-xs text-stone-500">Pon un presupuesto para ver si la lista entra.</p>
        )}
        <p className="mt-3 text-xs text-stone-500">{list.disclaimer}</p>
      </section>

      <section className="rounded-3xl border border-white/8 bg-white/4 p-4 space-y-3">
        <div>
          <h2 className="font-medium">Alcohol (opcional)</h2>
          <p className="text-xs text-stone-500">
            No entra solo. Máx. ~2 tragos. Hipertensión y peso: soda/limón, nunca mixers dulces. Precios aprox.
          </p>
        </div>
        <ul className="space-y-2">
          {snap.alcoholOptions.map((p) => {
            const on = snap.alcoholShopping.includes(p.id);
            return (
              <li key={p.id} className="flex items-center justify-between gap-2 rounded-2xl bg-black/25 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm">{p.name}</p>
                  <p className="text-xs text-stone-500">
                    ~{rd(p.priceRd)} / {p.unit}
                  </p>
                </div>
                <button
                  type="button"
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${
                    on ? "bg-amber-400 text-stone-950" : "border border-white/10 text-stone-300"
                  }`}
                  onClick={() => void patch({ alcoholProductId: p.id, alcoholIncluded: !on })}
                >
                  {on ? "En la lista" : "Añadir"}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {list.sections.map((section) => (
        <section key={section.id} className="space-y-2">
          <div className="flex items-baseline justify-between">
            <h2 className="font-medium">{section.label}</h2>
            <p className="text-xs text-stone-500">{rd(section.subtotalRd)}</p>
          </div>
          <ul className="space-y-2">
            {section.items.map((item) => {
              const checked = bought.has(item.productId);
              return (
                <li key={item.productId}>
                  <label
                    className={`flex items-start gap-3 rounded-3xl border p-4 ${
                      checked ? "border-emerald-400/30 bg-emerald-400/10" : "border-white/8 bg-white/4"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-1 h-5 w-5 accent-amber-400"
                      checked={checked}
                      onChange={() => void patch({ productId: item.productId, bought: !checked })}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm leading-snug ${checked ? "text-stone-500 line-through" : ""}`}>
                        {item.name}
                      </span>
                      <span className="block text-xs text-stone-500">
                        {item.qty} {item.unit}
                        {item.optionalAlcohol ? " · alcohol opcional" : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm text-stone-300">{rd(item.lineTotalRd)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {status ? <p className="text-sm text-rose-200">{status}</p> : null}
    </div>
  );
}
