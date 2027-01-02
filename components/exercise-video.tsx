"use client";

import { useEffect, useRef, useState } from "react";
import type { TodayExercise } from "@/lib/exercise-swaps";
import { exercisePhoto, exerciseVideo, type ExerciseVideo } from "@/lib/exercise-videos";
import { Button, buttonVariants } from "./ui/button";
import { Input } from "./ui/input";

/**
 * The technique video in a small window over the app, so he never leaves it by accident.
 * Closing removes the player, which also stops the sound.
 */
function VideoWindow({ name, video, onClose }: { name: string; video: ExerciseVideo & { id: string }; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    // showModal would focus the player, and then Escape goes to YouTube instead of closing.
    closeRef.current?.focus();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={`Video: ${name}`}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-3xl bg-[var(--dial)] p-0 text-[var(--ink)] backdrop:bg-[#1e2a24]/70"
    >
      <div className="aspect-video bg-[#1e2a24]">
        <iframe
          title={`Cómo se hace: ${name}`}
          src={`https://www.youtube-nocookie.com/embed/${video.id}?playsinline=1&rel=0&hl=es`}
          className="h-full w-full border-0"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
      <div className="p-5">
        <h3 className="font-serif text-lg leading-tight">{name}</h3>
        <p className="mt-1 text-sm text-[var(--muted)]">Video de {video.channel}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button ref={closeRef} type="button" className={buttonVariants({ size: "sm", className: "h-11 flex-1 whitespace-nowrap" })} onClick={() => ref.current?.close()}>
            Cerrar
          </button>
          <a href={video.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "secondary", size: "sm", className: "h-11 flex-1 whitespace-nowrap px-3" })}>
            Abrir en YouTube
          </a>
        </div>
      </div>
    </dialog>
  );
}

const LINK = "inline-flex min-h-11 items-center text-sm font-semibold text-[var(--area)] underline underline-offset-4";

/** Opens the video inside the app. Without a chosen video, a YouTube search, which says where it goes. */
export function VideoLink({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const v = exerciseVideo(name);
  if (!v) return null;
  if (!v.id) {
    return (
      <a href={v.url} target="_blank" rel="noopener noreferrer" aria-label={`Buscar en YouTube: ${name}`} className={LINK}>
        Buscar en YouTube
      </a>
    );
  }
  return (
    <>
      <button type="button" className={LINK} aria-label={`Ver video de ${name}`} onClick={() => setOpen(true)}>
        Ver video
      </button>
      {open ? <VideoWindow name={name} video={{ ...v, id: v.id }} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** Our photo of the exercise, or a plain tile while there is none: never a photo of something else. */
export function Picture({ photo, className }: { photo: string | null; className: string }) {
  return photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photo} alt="" width={96} height={64} loading="lazy" className={`shrink-0 rounded-xl object-cover ${className}`} />
  ) : (
    <span className={`grid shrink-0 place-items-center rounded-xl bg-[var(--area-soft)] text-[var(--area)] ${className}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M8 12h8M6 7.5v9M18 7.5v9M3.5 10v4M20.5 10v4" />
      </svg>
    </span>
  );
}

/** One exercise of today's routine: photo, name, how much, how to do it, and another one for today. */
export function ExerciseRow({ exercise, onSwap }: { exercise: TodayExercise; onSwap: (to: string | null) => Promise<string | null> }) {
  const { name, dose, note, insteadOf, options = [] } = exercise;
  const [open, setOpen] = useState(false);
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const photo = exercisePhoto(name);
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
        <Picture photo={photo} className="h-16 w-24" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{name}</p>
          <p className="tabular-nums">{dose}</p>
          {note ? <p className="text-[13px] text-[var(--muted)]">{note}</p> : null}
          {insteadOf ? <p className="text-[13px] text-[var(--muted)]">Hoy, en vez de {insteadOf}</p> : null}
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <VideoLink name={name} />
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
                return (
                  <li key={o}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void pick(o)}
                      className="key key-light flex min-h-14 w-full items-center gap-3 rounded-xl border-[1.5px] border-[var(--area)] bg-[var(--dial)] p-1.5 pr-3 text-left font-semibold disabled:opacity-45"
                    >
                      <Picture photo={exercisePhoto(o)} className="h-12 w-[4.5rem]" />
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
