"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { TodayExercise } from "@/lib/exercise-swaps";
import type { HoyToca } from "@/lib/gamification";
import { PLAN } from "@/lib/plan";
import { sportDef } from "@/lib/sports";
import type { Workout } from "@/lib/types";
import { AreaPanel } from "./area";
import { f0, f1, TicketRow, WeightHero } from "./bascula";
import { CheckIn } from "./check-in";
import type { Dashboard } from "./dashboard-view";
import { ExerciseRow } from "./exercise-video";
import { SyncPhone } from "./sync-phone";
import { Button, LinkButton } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

/** Today: where you are (the scale), what to do (training, food), how the body is doing, and the check-in. */
export function HoyView() {
  const router = useRouter();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard");
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (!res.ok) throw new Error();
      setData((await res.json()) as Dashboard);
      setError("");
    } catch {
      setError("No se pudo cargar tu día. Revisa el internet.");
    }
  }, [router]);

  useEffect(() => {
    // The installed app stays open for days: coming back to it must show the right date.
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    const first = setTimeout(() => void load(), 0);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const problem = error ? (
    <div role="alert" className="panel space-y-3 p-5">
      <p>{error}</p>
      <Button variant="secondary" size="sm" className="h-11" onClick={() => void load()}>
        Cargar otra vez
      </Button>
    </div>
  ) : null;

  if (!data) return problem ?? <p className="text-[var(--muted)]">Cargando tu día…</p>;

  const log = data.todayLog ?? {};
  const bp = data.latestBp;
  const bpDate = bp && bp.date !== data.today ? `, ${shortDate(bp.date)}` : "";

  return (
    <div className="space-y-6">
      {problem}
      <header className="flex items-baseline justify-between gap-3">
        <h1 className="wide text-lg font-bold first-letter:uppercase">{longDate(data.today)}</h1>
        <div className="flex items-baseline gap-3 text-sm">
          <p className="text-[var(--muted)]">{planDay(data)}</p>
          <Link href="/guia" className="-my-3 py-3 font-semibold underline underline-offset-4">
            Guía
          </Link>
        </div>
      </header>

      {bp?.flag === "crisis" ? (
        <div role="alert" className="rounded-3xl border-2 border-[var(--needle)] bg-[var(--dial)] p-5">
          <h2 className="font-serif text-xl text-[var(--needle)]">Consulta a tu médico ahora</h2>
          <p className="mt-1 text-[15px]">
            Tu presión marcó {bp.systolic}/{bp.diastolic}
            {bpDate}. Desde 180/120 hay que buscar atención. Esto no es un diagnóstico.
          </p>
        </div>
      ) : null}

      <SyncPhone onArrive={load} />

      <WeightHero {...data.progress}>
        <WeighIn today={data.today} todayLb={log.weightLb ?? null} lastLb={data.progress.currentLb} onSaved={load} />
      </WeightHero>

      <Training
        date={data.today}
        plan={data.hoyToca}
        workouts={data.todayWorkouts ?? []}
        weekDone={data.workoutsWeek.done}
        weekTarget={data.workoutsWeek.target}
        onSaved={load}
      />

      <Food data={data} />

      <AreaPanel area="salud" title="Tu cuerpo">
        <dl className="-mt-2.5 text-[15px]">
          <TicketRow label="Presión" value={bp ? `${bp.systolic}/${bp.diastolic}${bpDate}` : "sin medir"} warn={bp != null && bp.flag !== "ok"} />
          <TicketRow label="Sueño" value={log.sleepHours != null ? `${f1(log.sleepHours)} h` : "sin datos"} />
          <TicketRow label="Pasos" value={log.steps != null ? f0(log.steps) : "sin datos"} />
          {!data.weekHasWaist ? <TicketRow label="Cintura" value="falta esta semana" /> : null}
        </dl>
        {bp?.flag === "high" ? (
          <p className="mt-3 text-sm text-rose-300">
            Tu presión está en 140/90 o más. Sigue tu medicación y coméntalo con tu médico.
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-3">
          <LinkButton href="/salud" className={PAIR}>
            Ver mis datos
          </LinkButton>
          <LinkButton href="/registro" className={PAIR}>
            Anotar a mano
          </LinkButton>
        </div>
      </AreaPanel>

      <CheckIn key={data.today} date={data.today} mood={data.checkin.mood} stress={data.checkin.stress} hunger={data.checkin.hunger} />

      <p className="text-center text-[13px] text-[var(--muted)]">
        Registro personal, no consejo médico. Las calorías de las fotos son aproximadas.
      </p>
    </div>
  );
}

function WeighIn({
  today,
  todayLb,
  lastLb,
  onSaved,
}: {
  today: string;
  todayLb: number | null;
  lastLb: number | null;
  onSaved: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: FormEvent) {
    e.preventDefault();
    const lb = Number(value.trim().replace(",", "."));
    if (!(lb >= 60 && lb <= 700)) {
      setError("Escribe tu peso en libras, por ejemplo 184.5.");
      return;
    }
    setBusy(true);
    setError("");
    const ok = await send("/api/logs", "PUT", { date: today, weightLb: lb });
    if (ok) {
      await onSaved();
      setOpen(false);
    } else {
      setError("No se guardó el peso. Inténtalo de nuevo.");
    }
    setBusy(false);
  }

  if (!open) {
    return (
      <Button
        variant={todayLb == null ? "default" : "secondary"}
        size="sm"
        className="h-11"
        onClick={() => {
          setValue(todayLb != null ? String(todayLb) : "");
          setError("");
          setOpen(true);
        }}
      >
        {todayLb == null ? "Anotar mi peso de hoy" : "Corregir el peso de hoy"}
      </Button>
    );
  }

  return (
    <form onSubmit={save} noValidate className="mx-auto max-w-[17rem] text-left">
      <Label htmlFor="weigh-in">Peso de hoy (lb)</Label>
      <div className="mt-1 flex gap-2">
        <Input
          id="weigh-in"
          autoFocus
          inputMode="decimal"
          autoComplete="off"
          placeholder={lastLb != null ? String(lastLb) : undefined}
          value={value}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "weigh-in-error" : undefined}
          onChange={(e) => setValue(e.target.value)}
        />
        <Button type="submit" disabled={busy || !value.trim()}>
          {busy ? "Guardando…" : "Guardar"}
        </Button>
      </div>
      {error ? (
        <p id="weigh-in-error" role="alert" className="mt-2 text-sm text-[var(--needle)]">
          {error}
        </p>
      ) : null}
      <Button variant="ghost" size="sm" className="h-11 px-0" disabled={busy} onClick={() => setOpen(false)} type="button">
        Cancelar
      </Button>
    </form>
  );
}

/** Two buttons side by side, same width; they stack when a small iPhone has no room. */
const PAIR = "h-11 flex-1 whitespace-nowrap px-2";

const PREVIEW = 3;

function Training({
  date,
  plan,
  workouts,
  weekDone,
  weekTarget,
  onSaved,
}: {
  date: string;
  plan: HoyToca;
  workouts: Workout[];
  weekDone: number;
  weekTarget: number;
  onSaved: () => Promise<void>;
}) {
  const [all, setAll] = useState(false);
  const [walk, setWalk] = useState(false);
  const exercises = plan.exercises ?? [];
  const shown = all ? exercises : exercises.slice(0, PREVIEW);

  /** Changes an exercise for today; returns what went wrong, if anything. */
  async function swap(from: string, to: string | null): Promise<string | null> {
    const fallback = "No se guardó el cambio. Inténtalo de nuevo.";
    try {
      const res = await fetch("/api/routine/swap", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, from, to }),
      });
      if (!res.ok) return ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? fallback;
    } catch {
      return fallback;
    }
    await onSaved();
    return null;
  }

  return (
    <AreaPanel area="ejercicio" title={`Hoy toca ${midSentence(plan.title)}`}>
      <p className="text-[15px] text-[var(--muted)]">
        {plan.hint.replace(/\.$/, "")}
        {plan.window ? `, ${plan.window}` : null}. Llevas {weekDone} de {weekTarget} sesiones esta semana.
      </p>

      {shown.length ? (
        <ol className="mt-2 text-[15px]">
          {shown.map((ex, i) => (
            <ExerciseRow key={`${i}-${(ex as TodayExercise).insteadOf ?? ex.name}`} exercise={ex} onSwap={(to) => swap((ex as TodayExercise).insteadOf ?? ex.name, to)} />
          ))}
        </ol>
      ) : null}
      {exercises.length > PREVIEW ? (
        <Button variant="ghost" size="sm" className="h-11 px-0" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? "Ver menos" : `Ver los ${exercises.length} ejercicios`}
        </Button>
      ) : null}

      {workouts.length ? (
        <div className="well mt-4 px-4 py-3">
          <h3 className="text-sm font-semibold">Ya hiciste</h3>
          <ul className="mt-1 space-y-2 text-[15px]">
            {workouts.map((w) => (
              <li key={w.id}>
                {workoutName(w)}
                <span className="block text-[13px] text-[var(--muted)]">{workoutFacts(w)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {walk ? (
        <WalkForm date={date} onSaved={onSaved} onClose={() => setWalk(false)} />
      ) : (
        <div className="mt-4 flex flex-wrap gap-3">
          <LinkButton href="/plan" variant={plan.fromRoutine ? "secondary" : "default"} className={PAIR}>
            {plan.fromRoutine ? "Ver la semana" : "Armar rutina"}
          </LinkButton>
          <Button variant="secondary" size="sm" className={PAIR} onClick={() => setWalk(true)}>
            Anotar caminata
          </Button>
        </div>
      )}
    </AreaPanel>
  );
}

function WalkForm({ date, onSaved, onClose }: { date: string; onSaved: () => Promise<void>; onClose: () => void }) {
  const [form, setForm] = useState({ durationMin: "", distanceKm: "", activeKcal: "", avgHr: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const ok = await send("/api/workouts", "POST", {
      date,
      sport: "walking",
      type: "Caminata al aire libre",
      durationMin: form.durationMin,
      distanceKm: form.distanceKm || undefined,
      activeKcal: form.activeKcal || undefined,
      avgHr: form.avgHr || undefined,
    });
    setBusy(false);
    if (!ok) {
      setError("No se guardó la caminata. Inténtalo de nuevo.");
      return;
    }
    await onSaved();
    onClose();
  }

  const field = (key: keyof typeof form, label: string, placeholder?: string) => (
    <div>
      <Label htmlFor={`walk-${key}`}>{label}</Label>
      <Input
        id={`walk-${key}`}
        className="mt-1"
        inputMode={key === "durationMin" ? "text" : "decimal"}
        autoComplete="off"
        placeholder={placeholder}
        value={form[key]}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
      />
    </div>
  );

  return (
    <form onSubmit={save} className="mt-4 border-t border-dashed border-[var(--rim)] pt-4">
      <h3 className="font-semibold">Caminata de hoy</h3>
      <p className="text-[13px] text-[var(--muted)]">Solo hace falta si el reloj no la mandó.</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {field("durationMin", "Duración", "26:10")}
        {field("distanceKm", "Kilómetros", "2.19")}
        {field("activeKcal", "Calorías")}
        {field("avgHr", "Pulso promedio")}
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-[var(--needle)]">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex items-center gap-4">
        <Button type="submit" disabled={busy || !form.durationMin.trim()}>
          {busy ? "Guardando…" : "Guardar caminata"}
        </Button>
        <Button type="button" variant="ghost" size="sm" className="h-11 px-0" disabled={busy} onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function Food({ data }: { data: Dashboard }) {
  const { nutrition, suggestions, meals } = data;
  const { calorieTarget, proteinTargetG } = data.sportFocus;
  const left = Math.round(calorieTarget - nutrition.calories);
  const planLabel = data.generatedPlans.find((p) => p.id === data.chosenStyle)?.label;
  const eaten = new Set(meals.map((m) => m.mealType));
  const pending = data.planned.filter((p) => !eaten.has(p.mealType));

  return (
    <AreaPanel area="comida" title={left >= 0 ? `Te quedan ${f0(left)} kcal` : `Te pasaste ${f0(-left)} kcal`}>
      {pending.length && !nutrition.usedManual ? (
        <p className="mb-4 text-[15px] text-[var(--muted)]">
          {planLabel ? `Menú ${planLabel}. ` : ""}
          {data.kcalRemaining >= 0
            ? `Con lo planificado te quedarían ${f0(data.kcalRemaining)} kcal.`
            : `Con lo planificado te pasarías ${f0(-data.kcalRemaining)} kcal.`}
        </p>
      ) : null}

      <div className="space-y-4">
        <Meter label="Calorías" value={nutrition.calories} target={calorieTarget} unit="kcal" limit noteless />
        <Meter label="Proteína" value={nutrition.proteinG} target={proteinTargetG} unit="g" />
        <Meter label="Sodio" value={nutrition.sodiumMg} target={PLAN.sodiumTargetMg} unit="mg" limit />
      </div>
      {nutrition.usedManual ? (
        <p className="mt-3 text-[13px] text-[var(--muted)]">Calorías y proteína son las que anotaste a mano.</p>
      ) : null}

      {meals.length ? (
        <FoodList title="Ya comiste">
          {meals.map((m) => (
            <FoodLine key={m.id} photo={m.photoThumb} label={m.mealType} name={m.description} kcal={m.calories} protein={m.proteinG} />
          ))}
        </FoodList>
      ) : null}
      {pending.length ? (
        <FoodList title="De tu menú te falta">
          {pending.map((p) => (
            <FoodLine key={p.id} label={p.mealType} name={p.name} kcal={p.calories} protein={p.proteinG} />
          ))}
        </FoodList>
      ) : null}
      {suggestions.length ? (
        <FoodList title={pending.length ? "Otras ideas" : "Ideas para lo que falta"}>
          {suggestions.map((s) => (
            <FoodLine key={s.group} label={s.label} name={s.item.name} kcal={s.item.calories} protein={s.item.proteinG} />
          ))}
        </FoodList>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-3">
        <LinkButton href="/comida" variant="default" className={PAIR}>
          Anotar comida
        </LinkButton>
        <LinkButton href="/menu" className={PAIR}>
          Ver el menú
        </LinkButton>
      </div>
    </AreaPanel>
  );
}

function FoodList({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-5">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="mt-1">{children}</ul>
    </div>
  );
}

function FoodLine({ label, name, kcal, protein, photo }: { label: string; name: string; kcal: number; protein: number; photo?: string }) {
  return (
    <li className="flex items-center gap-3 border-b border-dashed border-[var(--rim)] py-2.5 text-[15px] last:border-0">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-[var(--muted)] first-letter:uppercase">{label}</span>
        <span className="line-clamp-2">{name || "Sin descripción"}</span>
      </span>
      <span className="shrink-0 text-right tabular-nums">
        <span className="wide block font-semibold">{f0(kcal)} kcal</span>
        <span className="block text-[13px] text-[var(--muted)]">{f0(protein)} g proteína</span>
      </span>
    </li>
  );
}

/**
 * `limit`: going past the target is bad (needle red). Without it, reaching the target is the point.
 * `noteless`: skip the "sobre la meta" line when the card's title already says it.
 */
function Meter({ label, value, target, unit, limit, noteless }: { label: string; value: number; target: number; unit: string; limit?: boolean; noteless?: boolean }) {
  const over = Boolean(limit) && Math.round(value) > target;
  const pct = target > 0 ? Math.min(100, Math.max(0, (value / target) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between gap-3 text-[15px]">
        <span>{label}</span>
        <span className={`tabular-nums ${over ? "font-semibold text-[var(--needle)]" : ""}`}>
          {f0(value)} de {f0(target)} {unit}
        </span>
      </div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#dfe9e3]" aria-hidden="true">
        <div className={`h-full rounded-full ${over ? "bg-[var(--needle)]" : "bg-[var(--area)]"}`} style={{ width: `${pct}%` }} />
      </div>
      {over && !noteless ? (
        <p className="mt-1 text-[13px] text-[var(--needle)]">
          {f0(Math.round(value) - target)} {unit} sobre la meta
        </p>
      ) : null}
    </div>
  );
}

/** True when the server saved it; false on an error or with no connection. */
async function send(url: string, method: "POST" | "PUT", body: unknown) {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Apple Health and Health Connect send English names; the sport already has a Spanish one. */
function workoutName(w: Workout) {
  return w.title || (w.sport === "other" ? w.type : sportDef(w.sport).label);
}

function workoutFacts(w: Workout) {
  const time = w.start ? new Date(w.start) : null;
  return [
    time && !Number.isNaN(time.getTime())
      ? time.toLocaleTimeString("es-DO", { hour: "numeric", minute: "2-digit", timeZone: PLAN.timezone })
      : null,
    w.durationMin != null ? `${f0(w.durationMin)} min` : null,
    w.distanceKm ? `${w.distanceKm} km` : null,
    w.activeKcal != null ? `${f0(w.activeKcal)} kcal` : null,
    w.avgHr != null ? `${f0(w.avgHr)} lpm` : null,
  ]
    .filter(Boolean)
    .join(", ");
}

/** "Cuerpo completo A" → "cuerpo completo A", but "HIIT" stays. */
function midSentence(title: string) {
  return /^\p{Lu}\p{Ll}/u.test(title) ? title[0].toLowerCase() + title.slice(1) : title;
}

const atNoon = (iso: string) => new Date(`${iso}T12:00:00Z`);
function longDate(iso: string) {
  return atNoon(iso).toLocaleDateString("es-DO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}
function shortDate(iso: string) {
  return atNoon(iso).toLocaleDateString("es-DO", { day: "numeric", month: "short", timeZone: "UTC" });
}

function planDay({ dayNumber, goals }: Dashboard) {
  const total = goals.weeks * 7;
  if (dayNumber < 1) return `Empiezas el ${shortDate(goals.startDate)}`;
  if (dayNumber > total) return "Plan terminado";
  return `Día ${dayNumber} de ${total}`;
}
