"use client";

import { useEffect, useRef, useState } from "react";
import type { IScannerControls } from "@zxing/browser";
import { gramsAvailable, itemFromScan, normalizeBarcode, type Amount, type ScannedFood } from "@/lib/barcode";
import { compressImage } from "@/lib/image";
import { totalsFromItems } from "@/lib/meals";
import type { MealType } from "@/lib/plan";
import type { Meal } from "@/lib/types";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const SERVINGS = [0.5, 1, 1.5, 2, 3];
const SOURCE: Record<ScannedFood["source"], string> = {
  off: "Datos de Open Food Facts, una base que llena la gente. Revísalos con la etiqueta.",
  etiqueta: "La IA leyó la etiqueta que retrataste.",
  manual: "Datos corregidos por ti.",
};

type Stage =
  | { kind: "idle" }
  | { kind: "camera" }
  | { kind: "looking"; code: string }
  | { kind: "found"; food: ScannedFood; from: string }
  | { kind: "missing"; code: string; offline?: boolean }
  | { kind: "reading"; code: string };

async function makeReader() {
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import("@zxing/browser"),
    import("@zxing/library"),
  ]);
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(hints);
}

export function BarcodeFlow({
  mealType,
  date,
  onSaved,
  demoFood,
}: {
  mealType: MealType;
  date: string;
  onSaved: (meal: Meal) => void;
  /** Design previews only: opens straight on this food. */
  demoFood?: ScannedFood;
}) {
  const [open, setOpen] = useState(Boolean(demoFood));
  const [stage, setStage] = useState<Stage>(demoFood ? { kind: "found", food: demoFood, from: "off" } : { kind: "idle" });
  const [typed, setTyped] = useState("");
  const [amount, setAmount] = useState<Amount>({ kind: "servings", count: 1 });
  const [grams, setGrams] = useState("");
  const [recent, setRecent] = useState<ScannedFood[]>([]);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<IScannerControls | null>(null);
  const handled = useRef(false);

  useEffect(() => {
    if (!open) return;
    fetch("/api/foods/recent")
      .then((r) => r.json())
      .then((d) => setRecent((d?.foods as ScannedFood[]) ?? []))
      .catch(() => undefined);
  }, [open]);

  useEffect(() => () => controls.current?.stop(), []);

  function stopCamera() {
    controls.current?.stop();
    controls.current = null;
  }

  async function lookup(raw: string) {
    stopCamera();
    setError("");
    setDone("");
    const code = normalizeBarcode(raw);
    if (!code) {
      setError("Ese número no parece un código de barras completo. Revísalo.");
      setStage({ kind: "idle" });
      return;
    }
    setStage({ kind: "looking", code });
    const res = await fetch(`/api/foods/barcode?code=${code}`);
    const d = (await res.json().catch(() => null)) as
      | { found?: boolean; food?: ScannedFood; from?: string; offline?: boolean; error?: string }
      | null;
    if (!res.ok) {
      setError(d?.error || "No se pudo buscar el código.");
      setStage({ kind: "idle" });
      return;
    }
    if (d?.found && d.food) {
      setAmount({ kind: "servings", count: 1 });
      setGrams("");
      setStage({ kind: "found", food: d.food, from: d.from ?? "" });
    } else {
      setStage({ kind: "missing", code, offline: d?.offline });
    }
  }

  async function startCamera() {
    setError("");
    setDone("");
    setStage({ kind: "camera" });
    handled.current = false;
    try {
      const reader = await makeReader();
      // Wait a tick so the <video> is on the page.
      await new Promise((r) => setTimeout(r, 60));
      controls.current = await reader.decodeFromConstraints(
        { video: { facingMode: "environment" } },
        video.current ?? undefined,
        (result) => {
          if (result && !handled.current) {
            handled.current = true;
            void lookup(result.getText());
          }
        },
      );
    } catch {
      stopCamera();
      setStage({ kind: "idle" });
      setError("No pude abrir la cámara aquí. Usa “Foto del código” o escribe los números.");
    }
  }

  async function fromPhoto(file: File) {
    stopCamera();
    setError("");
    const url = URL.createObjectURL(file);
    try {
      const reader = await makeReader();
      const result = await reader.decodeFromImageUrl(url);
      await lookup(result.getText());
    } catch {
      setStage({ kind: "idle" });
      setError("No encontré un código en esa foto. Acércate más, que las barras queden derechas y con luz.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function readLabel(code: string, file: File) {
    setError("");
    setStage({ kind: "reading", code });
    const image = await compressImage(file);
    const res = await fetch("/api/foods/label", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, image }),
    });
    const d = (await res.json().catch(() => null)) as { food?: ScannedFood; error?: string } | null;
    if (!res.ok || !d?.food) {
      setError(d?.error || "No pude leer la etiqueta.");
      setStage({ kind: "missing", code });
      return;
    }
    setAmount({ kind: "servings", count: 1 });
    setStage({ kind: "found", food: d.food, from: "etiqueta" });
  }

  async function save(food: ScannedFood) {
    const item = itemFromScan(food, amount);
    if (!item) return;
    setError("");
    const totals = totalsFromItems([item]);
    const res = await fetch("/api/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date,
        meal: {
          mealType,
          description: item.name,
          items: [item],
          ...totals,
          answers: { codigo: food.barcode },
          usedAi: food.source === "etiqueta",
        },
      }),
    });
    const d = (await res.json().catch(() => null)) as { meal?: Meal; error?: string } | null;
    if (!res.ok || !d?.meal) {
      setError(d?.error || "No se pudo anotar.");
      return;
    }
    onSaved(d.meal);
    setDone(`Anotado: ${item.name}, ${item.portion}, ${item.calories} kcal.`);
    setStage({ kind: "idle" });
  }

  if (!open) {
    return (
      <Button variant="secondary" className="w-full" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <path d="M4 6v12M7 6v12M10 6v12M13 6v12M15 6v12M18 6v12M20 6v12" stroke="currentColor" strokeWidth="1.6" fill="none" />
        </svg>
        Escanear código de barras
      </Button>
    );
  }

  const item = stage.kind === "found" ? itemFromScan(stage.food, amount) : null;

  return (
    <section className="panel space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl">Código de barras</h2>
          <p className="text-sm text-[var(--muted)]">Para lo que viene en paquete, lata o botella.</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            stopCamera();
            setStage({ kind: "idle" });
            setOpen(false);
          }}
        >
          Cerrar
        </Button>
      </div>

      {stage.kind === "camera" ? (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-2xl bg-[var(--ink)]">
            <video ref={video} className="aspect-[4/3] w-full object-cover" muted playsInline />
            <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-[var(--needle)]" />
          </div>
          <p className="text-sm text-[var(--muted)]">Pon las barras en la línea roja, a un palmo del teléfono.</p>
          <Button variant="secondary" size="sm" onClick={() => { stopCamera(); setStage({ kind: "idle" }); }}>
            Parar la cámara
          </Button>
        </div>
      ) : null}

      {stage.kind === "idle" || stage.kind === "camera" ? (
        <>
          {stage.kind === "idle" ? (
            <div className="grid grid-cols-2 gap-3">
              <Button onClick={startCamera}>Abrir cámara</Button>
              <label className="key key-light inline-flex h-12 cursor-pointer items-center justify-center rounded-2xl border-[1.5px] border-[var(--ink)] bg-[var(--dial)] text-[15px] font-bold wide">
                Foto del código
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void fromPhoto(f);
                  }}
                />
              </label>
            </div>
          ) : null}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void lookup(typed);
            }}
          >
            <Input
              inputMode="numeric"
              aria-label="Números del código"
              placeholder="O escribe los números"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
            <Button type="submit" variant="secondary" disabled={typed.replace(/\D/g, "").length < 8}>
              Buscar
            </Button>
          </form>
          {recent.length && stage.kind === "idle" ? (
            <div>
              <p className="mb-2 text-sm font-semibold">Escaneados antes</p>
              <div className="flex flex-wrap gap-2">
                {recent.map((f) => (
                  <button
                    key={f.barcode}
                    type="button"
                    className="chip"
                    onClick={() => {
                      setAmount({ kind: "servings", count: 1 });
                      setStage({ kind: "found", food: f, from: "guardado" });
                    }}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {stage.kind === "looking" ? <p className="well p-3 text-sm">Buscando {stage.code}…</p> : null}
      {stage.kind === "reading" ? <p className="well p-3 text-sm">Leyendo la etiqueta…</p> : null}

      {stage.kind === "missing" ? (
        <div className="space-y-3">
          <p className="well p-3 text-sm">
            {stage.offline
              ? "No pude llegar a la base de productos ahora."
              : `El código ${stage.code} no está en la base de productos.`}{" "}
            Tírale una foto a la tabla de nutrición y la IA la lee. Se guarda para la próxima vez.
          </p>
          <label className="key inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-2xl bg-[var(--ink)] text-[15px] font-bold text-[var(--dial)] wide">
            Foto de la tabla de nutrición
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void readLabel(stage.code, f);
              }}
            />
          </label>
          <Button variant="ghost" size="sm" onClick={() => setStage({ kind: "idle" })}>
            Escanear otro
          </Button>
        </div>
      ) : null}

      {stage.kind === "found" ? (
        <div className="space-y-4">
          <div>
            <p className="text-lg font-semibold leading-snug">{stage.food.name}</p>
            <p className="text-sm text-[var(--muted)]">
              {[stage.food.brand, stage.food.servingLabel ? `Porción: ${stage.food.servingLabel}` : ""].filter(Boolean).join(". ")}
            </p>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Cuánto te comiste</legend>
            <div className="flex flex-wrap gap-2">
              {SERVINGS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="chip"
                  aria-pressed={amount.kind === "servings" && amount.count === n}
                  onClick={() => {
                    setGrams("");
                    setAmount({ kind: "servings", count: n });
                  }}
                >
                  {n === 0.5 ? "½" : n === 1.5 ? "1½" : n} {n === 1 ? "porción" : "porciones"}
                </button>
              ))}
            </div>
            {gramsAvailable(stage.food) ? (
              <div className="mt-3 flex items-center gap-2">
                <Input
                  className="w-32"
                  inputMode="decimal"
                  aria-label="Gramos o mililitros"
                  placeholder="Gramos"
                  value={grams}
                  onChange={(e) => {
                    setGrams(e.target.value);
                    const g = Number(e.target.value.replace(",", "."));
                    if (g > 0) setAmount({ kind: "grams", grams: g });
                  }}
                />
                <span className="text-sm text-[var(--muted)]">g o ml, si lo pesaste</span>
              </div>
            ) : null}
          </fieldset>
          {item ? (
            <div className="well grid grid-cols-3 gap-2 p-3 text-center">
              <div>
                <p className="font-serif text-2xl tabular-nums">{item.calories}</p>
                <p className="text-[13px] text-[var(--muted)]">kcal</p>
              </div>
              <div>
                <p className="font-serif text-2xl tabular-nums">{Math.round(item.proteinG)}</p>
                <p className="text-[13px] text-[var(--muted)]">g proteína</p>
              </div>
              <div>
                <p className="font-serif text-2xl tabular-nums">{item.sodiumMg}</p>
                <p className="text-[13px] text-[var(--muted)]">mg sodio</p>
              </div>
              <p className="col-span-3 text-[13px] text-[var(--muted)]">
                Carbohidratos {Math.round(item.carbsG)} g, grasa {Math.round(item.fatG)} g
                {item.fiberG != null ? `, fibra ${item.fiberG} g` : ""}
                {item.sugarG != null ? `, azúcar ${item.sugarG} g` : ""}
              </p>
            </div>
          ) : (
            <p className="text-sm text-[var(--needle)]">Este producto no trae la porción en gramos. Escoge porciones.</p>
          )}
          <p className="text-[13px] text-[var(--muted)]">{SOURCE[stage.food.source]}</p>
          <div className="grid grid-cols-2 gap-3">
            <Button onClick={() => save(stage.food)} disabled={!item}>
              Anotar
            </Button>
            <Button variant="secondary" onClick={() => setStage({ kind: "missing", code: stage.food.barcode })}>
              Leer la etiqueta
            </Button>
          </div>
        </div>
      ) : null}

      {error ? <p className="text-sm text-[var(--needle)]">{error}</p> : null}
      {done ? <p className="text-sm font-semibold">{done}</p> : null}
    </section>
  );
}
