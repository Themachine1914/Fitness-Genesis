import Link from "next/link";

/** The proposed 4-tab navigation, styled per sample through CSS variables. */
const TABS = [
  { href: "/", label: "Hoy" },
  { href: "/comida", label: "Comida" },
  { href: "/registro", label: "Salud" },
  { href: "/menu", label: "Plan" },
];

export function NavMuestra({ className, activeClass }: { className: string; activeClass: string }) {
  return (
    <nav className={className} aria-label="Secciones">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {TABS.map((t, i) => (
          <li key={t.href}>
            <Link
              href={t.href}
              aria-current={i === 0 ? "page" : undefined}
              className={`block py-3 text-center text-[13px] focus-visible:outline-2 focus-visible:outline-offset-[-4px] ${i === 0 ? activeClass : "opacity-60"}`}
            >
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function SampleSwitcher({ current, className }: { current: "bascula" | "marcador" | "cuenta"; className: string }) {
  const items = [
    { id: "bascula", label: "Báscula" },
    { id: "marcador", label: "Marcador" },
    { id: "cuenta", label: "Cuenta" },
  ] as const;
  return (
    <div className={className}>
      <span className="opacity-70">Muestra:</span>
      {items.map((it) => (
        <Link
          key={it.id}
          href={`/muestras/${it.id}`}
          aria-current={it.id === current ? "page" : undefined}
          className={it.id === current ? "font-semibold underline underline-offset-4" : "opacity-70 hover:opacity-100"}
        >
          {it.label}
        </Link>
      ))}
    </div>
  );
}
