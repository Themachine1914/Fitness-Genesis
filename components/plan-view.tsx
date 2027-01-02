"use client";

import { useEffect, useState } from "react";
import { Picture, VideoLink } from "@/components/exercise-video";
import { exercisePhoto } from "@/lib/exercise-videos";
import { Button, LinkButton } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { TargetSuggestion } from "@/lib/food-targets";
import { ACTIVITIES, EQUIPMENT, PLACES, WEEKDAYS, labelsFor, type Profile } from "@/lib/profile";
import { DAY_KINDS, type DayKind, type Routine, type RoutineDay } from "@/lib/routine";
import { cn } from "@/lib/utils";

const MINUTES = [30, 45, 60, 75, 90];

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body.error || `Error ${res.status}`);
  return body;
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className="chip" aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}

function toggle<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function SectionHead({ step, title, note }: { step: number; title: string; note?: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="wide grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--area)] text-sm font-extrabold text-[var(--dial)]">
        {step}
      </span>
      <div>
        <h2 className="font-serif text-xl leading-tight">{title}</h2>
        {note ? <p className="mt-0.5 text-sm text-[var(--muted)]">{note}</p> : null}
      </div>
    </div>
  );
}

type TargetsData = { suggestion: TargetSuggestion; current: { calorieTarget: number; proteinTargetG: number } };

/** `demo` fills the screen with sample data and skips the API (for design previews). */
export function PlanView({ demo }: { demo?: { profile: Profile; routine: Routine; targets: TargetsData } } = {}) {
  const [profile, setProfile] = useState<Profile | null>(demo?.profile ?? null);
  const [routine, setRoutine] = useState<Routine | null>(demo?.routine ?? null);
  const [routineSaved, setRoutineSaved] = useState(Boolean(demo));
  const [targets, setTargets] = useState<TargetsData | null>(demo?.targets ?? null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (demo) return;
    api<{ routine: Routine; saved: boolean; profile: Profile }>("/api/routine")
      .then((d) => {
        setProfile(d.profile);
        setRoutine(d.routine);
        setRoutineSaved(d.saved);
      })
      .catch((e: Error) => setError(e.message));
    api<TargetsData>("/api/food-targets").then(setTargets).catch(() => undefined);
  }, [demo]);

  if (error) return <p className="panel p-5 text-[var(--needle)]">{error}</p>;
  if (!profile || !routine) return <p className="panel p-5 text-[var(--muted)]">Cargando tu plan…</p>;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-serif text-3xl">Tu plan</h1>
        <p className="mt-1 text-[var(--muted)]">
          Dime con qué cuentas y la app te arma la semana de ejercicio y las metas de comida. Tú cambias lo que quieras.
        </p>
      </header>
      <ProfileSection
        profile={profile}
        onSaved={(p) => {
          setProfile(p);
          api<TargetsData>("/api/food-targets").then(setTargets).catch(() => undefined);
        }}
      />
      <RoutineSection
        routine={routine}
        saved={routineSaved}
        profileSet={Boolean(profile.updatedAt)}
        onChange={(r, saved) => {
          setRoutine(r);
          setRoutineSaved(saved);
        }}
      />
      <TargetsSection data={targets} onApplied={(current) => targets && setTargets({ ...targets, current })} />
      <section className="panel p-5">
        <SectionHead
          step={4}
          title="Plan de comida de la semana"
          note="Sale del menú con tus metas. Los platos con comidas que no comes van de últimos."
        />
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/menu" variant="default">
            Ver el menú de la semana
          </LinkButton>
          <LinkButton href="/compras">Lista de compras</LinkButton>
        </div>
      </section>
    </div>
  );
}

/* ---------------- 1. Perfil ---------------- */

function ProfileSection({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
  const [editing, setEditing] = useState(!profile.updatedAt);
  const [draft, setDraft] = useState(profile);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setDraft((d) => ({ ...d, [k]: v }));

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      const { profile: saved } = await api<{ profile: Profile }>("/api/profile", {
        method: "PUT",
        body: JSON.stringify(draft),
      });
      setDraft(saved);
      onSaved(saved);
      setEditing(false);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    const place = labelsFor(PLACES, [profile.place])[0];
    const gear = labelsFor(EQUIPMENT, profile.equipment);
    const days = labelsFor(WEEKDAYS.map((w) => ({ id: w.id, label: w.short })), profile.days);
    return (
      <section className="panel p-5">
        <SectionHead step={1} title="Con qué cuentas" />
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
          {profile.startWeightLb || profile.goalWeightLb ? (
            <>
              <dt className="text-[var(--muted)]">Meta</dt>
              <dd>
                {profile.startWeightLb ? `${profile.startWeightLb} lb` : "—"} a {profile.goalWeightLb ? `${profile.goalWeightLb} lb` : "—"}
                {profile.weeks ? ` en ${profile.weeks} semanas` : ""}
              </dd>
            </>
          ) : null}
          <dt className="text-[var(--muted)]">Dónde</dt>
          <dd>{place}</dd>
          <dt className="text-[var(--muted)]">Equipo</dt>
          <dd>{gear.length ? gear.join(", ") : "Nada en particular"}{profile.equipmentNotes ? `. ${profile.equipmentNotes}` : ""}</dd>
          <dt className="text-[var(--muted)]">Días</dt>
          <dd>
            {days.join(", ") || "Sin escoger"}, {profile.minutesPerSession} min{profile.timeOfDay ? `, ${profile.timeOfDay}` : ""}
          </dd>
          {profile.limits ? (
            <>
              <dt className="text-[var(--muted)]">Cuidar</dt>
              <dd>{profile.limits}</dd>
            </>
          ) : null}
          {profile.foodsNo ? (
            <>
              <dt className="text-[var(--muted)]">No comes</dt>
              <dd>{profile.foodsNo}</dd>
            </>
          ) : null}
        </dl>
        <Button variant="secondary" size="sm" className="mt-4" onClick={() => setEditing(true)}>
          Editar
        </Button>
      </section>
    );
  }

  return (
    <section className="panel p-5">
      <SectionHead step={1} title="Con qué cuentas" note="Esto es lo que la IA usa para armarte la rutina." />
      <div className="space-y-5">
        <fieldset className="space-y-3">
          <legend className="mb-1 text-sm font-semibold">Tu meta</legend>
          <p className="text-[13px] text-[var(--muted)]">Lo que dejes vacío se queda como está.</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label htmlFor="g-name">Tu nombre</Label>
              <Input id="g-name" className="mt-1" value={draft.displayName} onChange={(e) => set("displayName", e.target.value)} />
            </div>
            <NumberField id="g-age" label="Edad" value={draft.age} onChange={(v) => set("age", v)} />
            <div>
              <p className="mb-1 text-sm font-semibold">Sexo</p>
              <div className="flex gap-2">
                <Chip on={draft.sex === "male"} onClick={() => set("sex", "male")}>Hombre</Chip>
                <Chip on={draft.sex === "female"} onClick={() => set("sex", "female")}>Mujer</Chip>
              </div>
            </div>
            <NumberField id="g-start" label="Peso al empezar (lb)" value={draft.startWeightLb} onChange={(v) => set("startWeightLb", v)} />
            <NumberField id="g-goal" label="Peso meta (lb)" value={draft.goalWeightLb} onChange={(v) => set("goalWeightLb", v)} />
            <div>
              <Label htmlFor="g-date">Fecha de inicio</Label>
              <Input
                id="g-date"
                className="mt-1"
                type="date"
                value={draft.startDate ?? ""}
                onChange={(e) => set("startDate", e.target.value || null)}
              />
            </div>
            <NumberField id="g-weeks" label="Semanas del plan" value={draft.weeks} onChange={(v) => set("weeks", v)} />
          </div>
          <div>
            <Label htmlFor="g-cond">Condiciones de salud que la app debe tomar en cuenta</Label>
            <Input
              id="g-cond"
              className="mt-1"
              placeholder="Presión alta, diabetes…"
              value={draft.conditionsText}
              onChange={(e) => set("conditionsText", e.target.value)}
            />
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Dónde entrenas</legend>
          <div className="flex flex-wrap gap-2">
            {PLACES.map((p) => (
              <Chip key={p.id} on={draft.place === p.id} onClick={() => set("place", p.id)}>
                {p.label}
              </Chip>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Qué tienes a mano</legend>
          <div className="flex flex-wrap gap-2">
            {EQUIPMENT.map((e) => (
              <Chip key={e.id} on={draft.equipment.includes(e.id)} onClick={() => set("equipment", toggle(draft.equipment, e.id))}>
                {e.label}
              </Chip>
            ))}
          </div>
          <Input
            className="mt-3"
            placeholder="Algo más: mancuernas de 25 lb, una escalera…"
            value={draft.equipmentNotes}
            onChange={(e) => set("equipmentNotes", e.target.value)}
          />
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Qué días puedes</legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((w) => (
              <Chip key={w.id} on={draft.days.includes(w.id)} onClick={() => set("days", toggle(draft.days, w.id).sort())}>
                {w.short}
              </Chip>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Cuánto tiempo por día</legend>
          <div className="flex flex-wrap gap-2">
            {MINUTES.map((m) => (
              <Chip key={m} on={draft.minutesPerSession === m} onClick={() => set("minutesPerSession", m)}>
                {m} min
              </Chip>
            ))}
          </div>
          <Input
            className="mt-3"
            placeholder="A qué hora: 5:30 a 7:30 de la mañana"
            value={draft.timeOfDay}
            onChange={(e) => set("timeOfDay", e.target.value)}
          />
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Qué te gusta hacer</legend>
          <div className="flex flex-wrap gap-2">
            {ACTIVITIES.map((a) => (
              <Chip key={a.id} on={draft.likes.includes(a.id)} onClick={() => set("likes", toggle(draft.likes, a.id))}>
                {a.label}
              </Chip>
            ))}
          </div>
        </fieldset>
        <div>
          <Label htmlFor="limits">Lesiones o algo que cuidar</Label>
          <Textarea
            id="limits"
            className="mt-2 min-h-20"
            placeholder="Rodilla derecha, espalda baja…"
            value={draft.limits}
            onChange={(e) => set("limits", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="height">Estatura en centímetros</Label>
          <Input
            id="height"
            className="mt-2 w-40"
            inputMode="numeric"
            placeholder="180"
            value={draft.heightCm ?? ""}
            onChange={(e) => {
              const n = Number(e.target.value.replace(/[^\d.]/g, ""));
              set("heightCm", Number.isFinite(n) && n > 0 ? n : null);
            }}
          />
          <p className="mt-1 text-sm text-[var(--muted)]">
            {draft.heightCm ? `${Math.floor(draft.heightCm / 30.48)} pies ${Math.round((draft.heightCm / 2.54) % 12)} pulgadas. ` : ""}
            Hace falta para calcular tus metas de comida.
          </p>
        </div>
        <div>
          <Label htmlFor="yes">Comidas que te gustan</Label>
          <Textarea
            id="yes"
            className="mt-2 min-h-20"
            placeholder="Pollo guisado, habichuelas, mangú…"
            value={draft.foodsYes}
            onChange={(e) => set("foodsYes", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="no">Comidas que no comes</Label>
          <Textarea
            id="no"
            className="mt-2 min-h-20"
            placeholder="Separadas por coma: cerdo, mariscos"
            value={draft.foodsNo}
            onChange={(e) => set("foodsNo", e.target.value)}
          />
        </div>
        {msg ? <p className="text-sm text-[var(--needle)]">{msg}</p> : null}
        <div className="flex gap-3">
          <Button onClick={save} disabled={saving}>
            {saving ? "Guardando…" : "Guardar perfil"}
          </Button>
          {profile.updatedAt ? (
            <Button
              variant="ghost"
              onClick={() => {
                setDraft(profile);
                setEditing(false);
              }}
            >
              Cancelar
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        className="mt-1"
        inputMode="decimal"
        value={value ?? ""}
        onChange={(e) => {
          const n = Number(e.target.value.replace(",", ".").replace(/[^\d.]/g, ""));
          onChange(e.target.value.trim() && Number.isFinite(n) && n > 0 ? n : null);
        }}
      />
    </div>
  );
}

/* ---------------- 2. Rutina ---------------- */

const SOURCE_NOTE: Record<Routine["source"], string> = {
  ia: "La armó la IA con tu perfil y tus datos de Salud.",
  coach: "Es el plan de tu entrenador, ordenado por días.",
  base: "Es una base sin IA con tus días y tu equipo.",
  manual: "La editaste tú.",
};

function RoutineSection({
  routine,
  saved,
  profileSet,
  onChange,
}: {
  routine: Routine;
  saved: boolean;
  profileSet: boolean;
  onChange: (r: Routine, saved: boolean) => void;
}) {
  const [busy, setBusy] = useState<null | "ia" | "coach" | "save">(null);
  const [coachOpen, setCoachOpen] = useState(false);
  const [coachText, setCoachText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  async function build(mode: "ia" | "coach") {
    setBusy(mode);
    setMsg(null);
    try {
      const { routine: r } = await api<{ routine: Routine }>("/api/routine", {
        method: "POST",
        body: JSON.stringify({ mode, coachText }),
      });
      onChange(r, false);
      setCoachOpen(false);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    setBusy("save");
    setMsg(null);
    try {
      const { routine: r } = await api<{ routine: Routine }>("/api/routine", {
        method: "PUT",
        body: JSON.stringify({ routine }),
      });
      onChange(r, true);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const editDay = (weekday: number, patch: Partial<RoutineDay>) =>
    onChange(
      {
        ...routine,
        source: routine.source === "base" ? "manual" : routine.source === "manual" ? "manual" : routine.source,
        days: routine.days.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d)),
      },
      false,
    );

  return (
    <section className="panel p-5">
      <SectionHead
        step={2}
        title="Tu semana de ejercicio"
        note={saved ? SOURCE_NOTE[routine.source] : "Borrador. Guárdalo para que aparezca en Hoy."}
      />
      {!profileSet ? (
        <p className="well mb-4 p-3 text-sm">Llena primero “Con qué cuentas” para que la rutina use tu equipo y tus días.</p>
      ) : null}

      <ol className="divide-y divide-[var(--rim)] overflow-hidden rounded-2xl border border-[var(--rim)]">
        {routine.days.map((d) => {
          const wd = WEEKDAYS.find((w) => w.id === d.weekday)!;
          const isOpen = open === d.weekday;
          const rest = d.kind === "descanso";
          return (
            <li key={d.weekday} className={cn(rest ? "bg-[var(--well)]" : "bg-[var(--dial)]")}>
              <button
                type="button"
                className="flex w-full items-center gap-3 px-4 py-3 text-left"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : d.weekday)}
              >
                <span className="wide w-10 shrink-0 text-sm font-extrabold">{wd.short}</span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate font-semibold", rest && "font-normal text-[var(--muted)]")}>{d.title}</span>
                  {!rest ? (
                    <span className="block text-[13px] text-[var(--muted)]">
                      {DAY_KINDS.find((k) => k.id === d.kind)?.label}, {d.minutes} min, {d.exercises.length} ejercicios
                    </span>
                  ) : null}
                </span>
                <svg viewBox="0 0 24 24" className={cn("h-5 w-5 shrink-0 transition-transform", isOpen && "rotate-180")} aria-hidden="true">
                  <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
              {isOpen ? <DayEditor day={d} onEdit={(patch) => editDay(d.weekday, patch)} /> : null}
            </li>
          );
        })}
      </ol>

      {routine.notes ? <p className="mt-3 text-sm text-[var(--muted)]">{routine.notes}</p> : null}
      {msg ? <p className="mt-3 text-sm text-[var(--needle)]">{msg}</p> : null}

      {!saved ? (
        <Button className="mt-4 w-full" onClick={save} disabled={busy !== null}>
          {busy === "save" ? "Guardando…" : "Guardar esta rutina"}
        </Button>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button variant="secondary" size="sm" onClick={() => build("ia")} disabled={busy !== null}>
          {busy === "ia" ? "Armando…" : "Armar con IA"}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setCoachOpen((v) => !v)} disabled={busy !== null}>
          Pegar plan del coach
        </Button>
      </div>
      {coachOpen ? (
        <div className="mt-4">
          <Label htmlFor="coach">Plan de tu entrenador</Label>
          <Textarea
            id="coach"
            className="mt-2 min-h-40"
            placeholder="Pega aquí lo que te mandó, tal cual. La IA lo ordena por días sin cambiarle los ejercicios."
            value={coachText}
            onChange={(e) => setCoachText(e.target.value)}
          />
          <Button className="mt-3" size="sm" onClick={() => build("coach")} disabled={busy !== null || coachText.trim().length < 10}>
            {busy === "coach" ? "Ordenando…" : "Ordenar por días"}
          </Button>
        </div>
      ) : null}
      <p className="mt-4 text-[13px] text-[var(--muted)]">
        Con la presión alta, confirma la intensidad con tu médico antes de subir cargas.
      </p>
    </section>
  );
}

function DayEditor({ day, onEdit }: { day: RoutineDay; onEdit: (patch: Partial<RoutineDay>) => void }) {
  const setKind = (kind: DayKind) =>
    onEdit(
      kind === "descanso"
        ? { kind, title: "Descanso", minutes: 0, exercises: [] }
        : { kind, minutes: day.minutes || 45, title: day.kind === "descanso" ? DAY_KINDS.find((k) => k.id === kind)!.label : day.title },
    );
  const setEx = (i: number, patch: Partial<RoutineDay["exercises"][number]>) =>
    onEdit({ exercises: day.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) });

  return (
    <div className="space-y-4 border-t border-dashed border-[var(--rim)] px-4 pb-5 pt-4">
      <div className="flex flex-wrap gap-2">
        {DAY_KINDS.map((k) => (
          <Chip key={k.id} on={day.kind === k.id} onClick={() => setKind(k.id)}>
            {k.label}
          </Chip>
        ))}
      </div>
      {day.kind !== "descanso" ? (
        <>
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <div>
              <Label htmlFor={`t${day.weekday}`}>Nombre</Label>
              <Input id={`t${day.weekday}`} className="mt-1" value={day.title} onChange={(e) => onEdit({ title: e.target.value })} />
            </div>
            <div>
              <Label htmlFor={`m${day.weekday}`}>Minutos</Label>
              <Input
                id={`m${day.weekday}`}
                className="mt-1"
                inputMode="numeric"
                value={day.minutes || ""}
                onChange={(e) => onEdit({ minutes: Math.min(240, Number(e.target.value.replace(/\D/g, "")) || 0) })}
              />
            </div>
          </div>
          <ul className="space-y-3">
            {day.exercises.map((ex, i) => (
              <li key={i} className="well space-y-2 p-3">
                {ex.name.trim() ? (
                  <div className="flex flex-wrap items-center gap-x-4">
                    <Picture photo={exercisePhoto(ex.name)} className="h-24 w-36" />
                    <VideoLink name={ex.name} />
                  </div>
                ) : null}
                <div className="grid grid-cols-[1fr_6.5rem] gap-2">
                  <Input aria-label="Ejercicio" value={ex.name} onChange={(e) => setEx(i, { name: e.target.value })} />
                  <Input aria-label="Series o minutos" value={ex.dose} placeholder="3 × 10" onChange={(e) => setEx(i, { dose: e.target.value })} />
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    aria-label="Nota"
                    className="h-10 text-sm"
                    placeholder="Nota (opcional)"
                    value={ex.note}
                    onChange={(e) => setEx(i, { note: e.target.value })}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Quitar ${ex.name}`}
                    onClick={() => onEdit({ exercises: day.exercises.filter((_, j) => j !== i) })}
                  >
                    Quitar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onEdit({ exercises: [...day.exercises, { name: "", dose: "", note: "" }] })}
          >
            Agregar ejercicio
          </Button>
        </>
      ) : null}
    </div>
  );
}

/* ---------------- 3. Metas de comida ---------------- */

function TargetsSection({
  data,
  onApplied,
}: {
  data: { suggestion: TargetSuggestion; current: { calorieTarget: number; proteinTargetG: number } } | null;
  onApplied: (current: { calorieTarget: number; proteinTargetG: number }) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!data) {
    return (
      <section className="panel area-comida p-5">
        <SectionHead step={3} title="Metas de comida" />
        <p className="text-[var(--muted)]">Calculando con tus datos…</p>
      </section>
    );
  }
  const s = data.suggestion;
  const same = s.calorieTarget === data.current.calorieTarget && s.proteinTargetG === data.current.proteinTargetG;

  async function apply() {
    if (s.calorieTarget == null) return;
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/settings", {
        method: "PUT",
        body: JSON.stringify({ calorieTarget: s.calorieTarget, proteinTargetG: s.proteinTargetG }),
      });
      onApplied({ calorieTarget: s.calorieTarget, proteinTargetG: s.proteinTargetG });
      setMsg("Listo. Hoy, Comida y el menú ya usan estas metas.");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const rows: [string, string][] = [];
  if (s.restKcal != null) rows.push(["Lo que quemas en reposo", `${s.restKcal.toLocaleString("es-DO")} kcal`]);
  rows.push([
    "Actividad según Salud",
    s.avgActiveKcal != null ? `${s.avgActiveKcal.toLocaleString("es-DO")} kcal (${s.activeDays} días)` : "Sin datos todavía",
  ]);
  if (s.dayKcal != null) rows.push(["Tu gasto del día, con digestión", `${s.dayKcal.toLocaleString("es-DO")} kcal`]);
  rows.push(["Menos, para bajar 1¼ lb por semana", `−${s.deficitKcal} kcal`]);

  return (
    <section className="panel area-comida p-5">
      <SectionHead step={3} title="Metas de comida" note="Salen de tu peso, tu estatura y lo que gastas de verdad." />
      {s.calorieTarget == null ? (
        <p className="well p-3 text-sm">Falta {s.missing.join(" y ")}. Ponla en “Con qué cuentas” y aquí sale tu cuenta.</p>
      ) : (
        <>
          <dl className="divide-y divide-dashed divide-[var(--rim)] text-[15px]">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 py-2">
                <dt className="text-[var(--muted)]">{k}</dt>
                <dd className="tabular-nums font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="well p-3">
              <p className="text-sm text-[var(--muted)]">Calorías al día</p>
              <p className="font-serif text-3xl tabular-nums">{s.calorieTarget.toLocaleString("es-DO")}</p>
              <p className="text-[13px] text-[var(--muted)]">Ahora usas {data.current.calorieTarget.toLocaleString("es-DO")}</p>
            </div>
            <div className="well p-3">
              <p className="text-sm text-[var(--muted)]">Proteína al día</p>
              <p className="font-serif text-3xl tabular-nums">{s.proteinTargetG} g</p>
              <p className="text-[13px] text-[var(--muted)]">¾ g por libra de tu meta</p>
            </div>
          </div>
          {s.flooredAtRest ? (
            <p className="mt-3 text-sm">La subí a lo que quemas en reposo: comer menos que eso no conviene.</p>
          ) : null}
          {!s.ready ? (
            <p className="mt-3 text-sm">Todavía no hay días con energía activa de Salud, así que la cuenta usa solo reposo.</p>
          ) : null}
          {s.trendLbPerWeek != null ? (
            <p className="mt-3 text-sm text-[var(--muted)]">
              En las últimas semanas vas {s.trendLbPerWeek <= 0 ? "bajando" : "subiendo"} {Math.abs(s.trendLbPerWeek)} lb por semana.
            </p>
          ) : null}
          <Button className="mt-4 w-full" onClick={apply} disabled={busy || same}>
            {same ? "Ya usas estas metas" : busy ? "Guardando…" : "Usar estas metas"}
          </Button>
          {msg ? <p className="mt-2 text-sm">{msg}</p> : null}
        </>
      )}
    </section>
  );
}
