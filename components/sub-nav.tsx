"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Second-level links inside a section (Comida: foto, menú, compras; Salud: datos, anotar, conexión). */
export function SubNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="En esta sección" className="mb-5 flex gap-2 overflow-x-auto">
      {items.map((it) => {
        const active = path === it.href;
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full border-2 border-[var(--ink)] px-4 py-1.5 text-sm font-semibold ${
              active ? "bg-[var(--ink)] text-[var(--dial)]" : ""
            }`}
          >
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

export const COMIDA_LINKS = [
  { href: "/comida", label: "Foto del plato" },
  { href: "/menu", label: "Menú" },
  { href: "/compras", label: "Compras" },
];

export const SALUD_LINKS = [
  { href: "/salud", label: "Tus datos" },
  { href: "/registro", label: "Anotar a mano" },
  { href: "/atajo", label: "Conexión" },
];
