"use client";

import { useState } from "react";
import type { TodayExercise } from "@/lib/exercise-swaps";
import { exerciseVideo } from "@/lib/exercise-videos";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

/** The cover of the technique video; a tap opens it in YouTube. */
function Photo({ url, photo, name }: { url: string; photo: string; name: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Ver en YouTube cómo se hace: ${name}`} className="relative block w-24 shrink-0 overflow-hidden rounded-xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo} alt="" width={96} height={54} loading="lazy" referrerPolicy="no-referrer" className="h-[3.375rem] w-24 object-cover" onError={() => setBroken(true)} />
      <span className="absolute bottom-1 right-1 grid h-5 w-5 place-items-center rounded-full bg-[#1e2a24]" aria-hidden="true">
        <svg viewBox="0 0 10 10" className="ml-px h-2.5 w-2.5">
          <path d="M2 1l7 4-7 4z" fill="#fff" />
        </svg>
      </span>
    </a>
  );
}

export function VideoLink({ name }: { name: string }) {
  const v = exerciseVideo(name);
  if (!v) return null;
  return (
    <a
      href={v.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${v.photo ? "Ver video" : "Buscar video"} de ${name}`}
      className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--area)] underline underline-offset-4"
    >
      {v.photo ? "Ver video" : "Buscar video"}
    </a>
  );
}

/** One exercise of today's routine: photo, name, how much, how to do it, and another one for today. */
export function ExerciseRow({ exercise, onSwap }: { exercise: TodayExercise; onSwap: (to: string | null) => Promise<string | null> }) {
  const { name, dose, note, insteadOf, options = [] } = exercise;
  const [open, setOpen] = useState(false);
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const v = exerciseVideo(name);
  const canSwap = !/^(calentamiento|estiramiento)/i.test(insteadOf ?? name);

  async function pick(to: string | null) {
    setBusy(true);
    setError("");
    const problem = await onSwap(to);
    setBusy(false);
    if (problem) {
      setError(problem);
      return;
    }
    setOpen(false);
    setOther("");
  }

  return (
    <li className="border-b border-dashed border-[var(--rim)] py-2.5 last:border-0">
      <div className="flex items-center gap-3">
        {v?.photo ? <Photo key={v.photo} url={v.url} photo={v.photo} name={name} /> : null}
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{name}</p>
          <p className="tabular-nums">{dose}</p>
          {note ? <p className="text-[13px] text-[var(--muted)]">{note}</p> : null}
          {insteadOf ? <p className="text-[13px] text-[var(--muted)]">Hoy, en vez de {insteadOf}</p> : null}
        </div>
        <div className="flex shrink-0 flex-col items-end">
          {v ? <VideoLink name={name} /> : null}
          {canSwap ? (
            <button
              type="button"
              className="min-h-11 text-sm font-semibold text-[var(--area)] underline underline-offset-4"
              aria-expanded={open}
              aria-label={`${open ? "Cerrar" : "Cambiar"} ${name}`}
              onClick={() => {
                setError("");
                setOpen((o) => !o);
              }}
            >
              {open ? "Cerrar" : "Cambiar"}
            </button>
          ) : null}
        </div>
      </div>
      {open ? (
        <div className="well mt-2 space-y-3 p-4">
          <p className="text-sm">
            <span className="font-semibold">Cámbialo solo por hoy.</span> Tu rutina de la semana sigue igual.
          </p>
          {options.length ? (
            <ul className="space-y-2">
              {options.map((o) => {
                const photo = exerciseVideo(o)?.photo;
                return (
                  <li key={o}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void pick(o)}
                      className="key key-light flex min-h-14 w-full items-center gap-3 rounded-xl border-[1.5px] border-[var(--area)] bg-[var(--dial)] p-1.5 pr-3 text-left font-semibold disabled:opacity-45"
                    >
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={photo} alt="" width={78} height={44} referrerPolicy="no-referrer" className="h-11 w-[4.875rem] shrink-0 rounded-lg object-cover" />
                      ) : null}
                      <span className="min-w-0 pl-1">{o}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm">No tengo otro que sirva con tu equipo y lo que tienes que cuidar. Puedes escribir el tuyo.</p>
          )}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (other.trim()) void pick(other);
            }}
          >
            <Input
              aria-label={`Otro ejercicio en vez de ${insteadOf ?? name}`}
              placeholder={options.length ? "U otro que prefieras" : "Escribe otro ejercicio"}
              maxLength={80}
              value={other}
              onChange={(e) => setOther(e.target.value)}
            />
            <Button type="submit" disabled={busy || !other.trim()}>
              Usar
            </Button>
          </form>
          {insteadOf ? (
            <Button variant="ghost" size="sm" className="h-11 px-0" disabled={busy} onClick={() => void pick(null)}>
              Volver a {insteadOf}
            </Button>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-[var(--needle)]">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
