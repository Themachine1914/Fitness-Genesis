import type { ReactNode } from "react";

/**
 * Each part of his day keeps one color everywhere: blue for exercise, green for food, purple for health.
 * The `area-…` classes in globals.css set the color; buttons, chips and bars inside pick it up.
 */
export type Area = "ejercicio" | "comida" | "salud";
export const AREA_CLASS: Record<Area, string> = { ejercicio: "area-ejercicio", comida: "area-comida", salud: "area-salud" };

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

const ICONS: Record<Area | "animo", ReactNode> = {
  ejercicio: <path d="M8 12h8M6 7.5v9M18 7.5v9M3.5 10v4M20.5 10v4" />,
  comida: (
    <>
      <circle cx="13.5" cy="12" r="7" />
      <circle cx="13.5" cy="12" r="3" />
      <path d="M3.5 4v16" />
    </>
  ),
  salud: <path d="M2 12h4l2.5-5 4 10 2.5-5H22" />,
  animo: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 14.5c1.8 2 5.2 2 7 0M9 9.5h.01M15 9.5h.01" />
    </>
  ),
};

/** A panel with its area's color across the top. */
export function AreaPanel({ area, icon, title, aside, children }: { area: Area; icon?: "animo"; title: string; aside?: ReactNode; children?: ReactNode }) {
  return (
    <section className={`panel overflow-hidden ${AREA_CLASS[area]}`}>
      <div className="flex items-center gap-3 bg-[var(--area-soft)] px-5 py-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--area)] text-[var(--dial)]">
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" {...stroke}>
            {ICONS[icon ?? area]}
          </svg>
        </span>
        <h2 className="font-serif min-w-0 flex-1 text-balance text-xl leading-tight">{title}</h2>
        {aside}
      </div>
      {children ? <div className="p-5">{children}</div> : null}
    </section>
  );
}
