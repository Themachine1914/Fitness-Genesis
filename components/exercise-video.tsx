"use client";

import { useState } from "react";
import { exerciseVideo } from "@/lib/exercise-videos";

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

/** One exercise of today's routine: photo, name, how much, and how to do it. */
export function ExerciseRow({ name, dose, note }: { name: string; dose: string; note: string }) {
  const v = exerciseVideo(name);
  return (
    <li className="flex items-center gap-3 border-b border-dashed border-[var(--rim)] py-2.5 last:border-0">
      {v?.photo ? <Photo key={v.photo} url={v.url} photo={v.photo} name={name} /> : null}
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug">{name}</p>
        <p className="tabular-nums">{dose}</p>
        {note ? <p className="text-[13px] text-[var(--muted)]">{note}</p> : null}
      </div>
      {v ? <VideoLink name={name} /> : null}
    </li>
  );
}
