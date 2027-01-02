"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

/** Line icons drawn for this app: the scale dial, a plate, a pulse, a week grid. */
const ICONS: Record<string, ReactNode> = {
  hoy: (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
      <path d="M4 15a8 8 0 0 1 16 0" />
      <path d="M12 15l3.5-5" />
      <path d="M3 19h18" />
    </svg>
  ),
  comida: (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
      <circle cx="13" cy="12" r="7" />
      <circle cx="13" cy="12" r="3.5" />
      <path d="M4 4v6M2.5 4v3.5a1.5 1.5 0 0 0 3 0V4M4 10v10" />
    </svg>
  ),
  salud: (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
      <path d="M2 12h4l2.5-5 4 10 2.5-5H22" />
    </svg>
  ),
  plan: (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
      <rect x="3" y="5" width="18" height="15" rx="2.5" />
      <path d="M3 10h18M8 3v4M16 3v4M7.5 14h2M11 14h2M14.5 14h2M7.5 17h2" />
    </svg>
  ),
};

/** Four places: today, food, health data, the plan (routine, food targets, progress). */
const items = [
  { href: "/", label: "Hoy", icon: "hoy", area: "", also: [] as string[] },
  { href: "/comida", label: "Comida", icon: "comida", area: "area-comida", also: ["/menu", "/compras"] },
  { href: "/salud", label: "Salud", icon: "salud", area: "area-salud", also: ["/registro", "/atajo"] },
  { href: "/plan", label: "Plan", icon: "plan", area: "area-ejercicio", also: ["/progreso", "/ajustes"] },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--rim)] bg-[var(--dial)] pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-20px_rgba(30,42,36,0.6)]"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4 px-2 py-1.5">
        {items.map((item) => {
          const active = path === item.href || item.also.includes(path);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "mx-auto flex w-full max-w-[5.5rem] flex-col items-center gap-0.5 rounded-2xl py-2 text-[13px] transition-colors",
                  item.area,
                  active ? "wide bg-[var(--area)] font-bold text-[var(--dial)]" : "font-medium text-[var(--muted)] hover:text-[var(--ink)]",
                )}
              >
                <span className="h-6 w-6">{ICONS[item.icon]}</span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
