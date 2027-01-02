"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { arrivedText, syncAge, SYNC_SHORTCUT_URL } from "@/lib/sync";
import type { LastHealthImport } from "@/lib/types";
import { buttonVariants } from "./ui/button";

const CHECK_EVERY = 3000;
/** How long to wait for the phone after the tap, and for a second send (workouts) after the first. */
const GIVE_UP = 90_000;
const SETTLE = 12_000;

async function fetchLast(): Promise<LastHealthImport | null> {
  const res = await fetch("/api/health/sync", { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return ((await res.json()) as { last: LastHealthImport | null }).last;
}

/** Shortcuts only exists on iPhone and iPad (an iPad says it is a Mac, but with a touch screen). */
function hasShortcuts() {
  return /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/**
 * When the phone last sent Health data, and a button to send now. The web can't read Health:
 * the button opens the Shortcut that runs Health Auto Export, and this waits for the data to land.
 */
export function SyncPhone({ onArrive }: { onArrive: () => void | Promise<void> }) {
  const [view, setView] = useState<{ last: LastHealthImport | null; now: number; ios: boolean } | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [message, setMessage] = useState<"none" | "arrived" | "nothing">("none");
  const arrive = useRef(onArrive);
  useEffect(() => {
    arrive.current = onArrive;
  }, [onArrive]);

  // Keep the "hace X min" true while the app is open.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      fetchLast()
        .then((last) => setView({ last, now: Date.now(), ios: hasShortcuts() }))
        .catch(() => undefined);
    };
    const first = setTimeout(refresh, 0);
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  useEffect(() => {
    if (!waiting) return;
    let seen = view?.last?.receivedAt ?? null;
    let landedAt = 0;
    let busy = false;
    const startedAt = Date.now();
    const timer = setInterval(async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const last = await fetchLast();
        if (last && last.receivedAt !== seen) {
          seen = last.receivedAt;
          landedAt = Date.now();
          setView((v) => (v ? { ...v, last, now: Date.now() } : v));
          setMessage("arrived");
          await arrive.current();
        }
      } catch {
        // No connection for a moment: the next check tries again.
      }
      busy = false;
      const now = Date.now();
      if (landedAt ? now - landedAt > SETTLE : now - startedAt > GIVE_UP) {
        setWaiting(false);
        if (!landedAt) setMessage("nothing");
      }
    }, CHECK_EVERY);
    return () => clearInterval(timer);
    // Only the tap starts the wait; `view` is read once as the starting point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);

  if (!view) return <div className="h-11" aria-hidden />;
  const { text, late } = syncAge(view.last?.receivedAt ?? null, view.now);

  return (
    <section aria-label="Sincronizar con el teléfono">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className={`text-sm ${late ? "font-semibold text-rose-300" : "text-[var(--muted)]"}`}>{text}</p>
        {view.ios ? (
          <a
            href={SYNC_SHORTCUT_URL}
            className={buttonVariants({ variant: late ? "default" : "secondary", size: "sm", className: "h-11 shrink-0" })}
            onClick={() => {
              setMessage("none");
              setWaiting(true);
            }}
          >
            Sincronizar
          </a>
        ) : null}
      </div>
      <div role="status" className="text-sm">
        {message === "arrived" && view.last ? <p className="mt-2 text-emerald-200">{arrivedText(view.last)}</p> : null}
        {message === "none" && waiting ? (
          <p className="mt-2 text-[var(--muted)]">
            Esperando los datos del iPhone…{" "}
            <Link href="/atajo#sincronizar" className="font-semibold underline underline-offset-4">
              ¿Primera vez? Prepara el atajo
            </Link>
          </p>
        ) : null}
        {message === "nothing" ? (
          <p className="mt-2">
            No llegó nada.{" "}
            <Link href="/atajo#sincronizar" className="font-semibold underline underline-offset-4">
              Revisa el atajo del botón
            </Link>{" "}
            o mira la{" "}
            <Link href="/guia#sincronizar" className="font-semibold underline underline-offset-4">
              guía
            </Link>
            .
          </p>
        ) : null}
      </div>
    </section>
  );
}
