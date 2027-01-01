"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Four places: today, food, health data, progress. Everything else hangs off them. */
const items = [
  { href: "/", label: "Hoy", also: [] as string[] },
  { href: "/comida", label: "Comida", also: ["/menu", "/compras"] },
  { href: "/salud", label: "Salud", also: ["/registro", "/atajo"] },
  { href: "/progreso", label: "Progreso", also: ["/ajustes"] },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-[var(--ink)] bg-[var(--enamel)] pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {items.map((item) => {
          const active = path === item.href || item.also.includes(path);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block py-3.5 text-center text-[14px]",
                  active ? "wide font-extrabold underline decoration-2 underline-offset-[6px]" : "text-stone-500",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
