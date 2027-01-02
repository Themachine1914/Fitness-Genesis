"use client";

import { useEffect, useState } from "react";
import { GUIDE_GROUPS, searchGuide, type GuideTopic } from "@/lib/guide";
import { AREA_CLASS } from "./area";
import { Button, LinkButton } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

/** "**Guardar**" in the guide's text is the name of something on screen: show it in bold. */
function Rich({ text }: { text: string }) {
  return text.split("**").map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));
}

function Topic({ topic, open, onToggle }: { topic: GuideTopic; open: boolean; onToggle: () => void }) {
  return (
    <li id={topic.id} className="scroll-mt-6 border-t border-[var(--rim)] first:border-0">
      <h3>
        <button type="button" aria-expanded={open} aria-controls={`${topic.id}-pasos`} onClick={onToggle} className="flex min-h-14 w-full items-center justify-between gap-3 px-5 py-3 text-left font-semibold">
          {topic.question}
          <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true">
            <path d="M6 9l6 6 6-6" fill="none" stroke="var(--area)" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>
      </h3>
      {open ? (
        <div id={`${topic.id}-pasos`} className="px-5 pb-5">
          <ol className="list-decimal space-y-2 pl-5 text-[15px] marker:font-bold marker:text-[var(--area)]">
            {topic.steps.map((s) => (
              <li key={s} className="pl-1">
                <Rich text={s} />
              </li>
            ))}
          </ol>
          {topic.note ? (
            <p className="mt-3 rounded-xl bg-[var(--area-soft)] px-4 py-3 text-sm">
              <Rich text={topic.note} />
            </p>
          ) : null}
          {topic.link ? (
            <LinkButton href={topic.link.href} className="mt-4 h-11">
              {topic.link.label}
            </LinkButton>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function GuideView() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  // /guia#sincronizar opens that topic.
  useEffect(() => {
    const show = () => {
      const id = window.location.hash.slice(1);
      if (!id) return;
      setOpen(id);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    };
    const first = setTimeout(show, 0);
    window.addEventListener("hashchange", show);
    return () => {
      clearTimeout(first);
      window.removeEventListener("hashchange", show);
    };
  }, []);

  const found = searchGuide(query);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-serif text-[2rem] leading-tight">Guía de uso</h1>
        <p className="mt-1 text-[15px] text-[var(--muted)]">Toca una pregunta para ver los pasos.</p>
      </header>
      <div>
        <Label htmlFor="guia-buscar">¿Qué quieres hacer?</Label>
        <Input id="guia-buscar" type="search" className="mt-1" placeholder="Peso, rutina, sincronizar…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {GUIDE_GROUPS.map((g) => {
        const topics = found.filter((t) => t.area === g.area);
        if (!topics.length) return null;
        return (
          <section key={g.area} className={`panel overflow-hidden ${g.area === "general" ? "" : AREA_CLASS[g.area]}`}>
            <h2 className={`font-serif px-5 py-4 text-xl ${g.area === "general" ? "border-b border-[var(--rim)]" : "bg-[var(--area-soft)]"}`}>{g.title}</h2>
            <ul>
              {topics.map((t) => (
                <Topic key={t.id} topic={t} open={open === t.id || found.length <= 2} onToggle={() => setOpen((o) => (o === t.id ? null : t.id))} />
              ))}
            </ul>
          </section>
        );
      })}
      {!found.length ? (
        <div role="status" className="panel space-y-3 p-5">
          <p>No encontré nada con “{query.trim()}”. Prueba con una sola palabra, como peso o rutina.</p>
          <Button variant="secondary" size="sm" className="h-11" onClick={() => setQuery("")}>
            Ver toda la guía
          </Button>
        </div>
      ) : null}
    </div>
  );
}
