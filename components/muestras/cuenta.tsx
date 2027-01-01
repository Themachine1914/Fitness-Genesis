"use client";

import Link from "next/link";
import { NavMuestra, SampleSwitcher } from "./nav-muestra";
import { fmt, fmt1, MEAL_LABEL, useHoy, type HoyData } from "./use-hoy";

/**
 * Muestra 3, "Cuenta": the day as the colmado receipt. Your meals are the items,
 * your calorie target is the budget, and what's left is the change.
 */
const C = {
  wall: "#7FB7D9",
  paper: "#F4F6F4",
  ink: "#23262B",
  faded: "#6B7078",
  stamp: "#3B3FA8",
  red: "#D23B2F",
};

const SODIUM_TARGET = 1500;

function Torn({ flip }: { flip?: boolean }) {
  return (
    <div
      aria-hidden
      className="h-3"
      style={{
        background: `linear-gradient(${flip ? "-45deg" : "135deg"}, transparent 8px, ${C.paper} 0) 0 0 / 16px 16px repeat-x, linear-gradient(${flip ? "45deg" : "-135deg"}, transparent 8px, ${C.paper} 0) 0 0 / 16px 16px repeat-x`,
      }}
    />
  );
}

function Line({ left, right, strong, color }: { left: React.ReactNode; right: React.ReactNode; strong?: boolean; color?: string }) {
  return (
    <div className={`flex items-baseline gap-2 ${strong ? "font-bold" : ""}`} style={{ color }}>
      <span className="shrink-0">{left}</span>
      <span aria-hidden className="min-w-4 flex-1 translate-y-[-3px] border-b-2 border-dotted" style={{ borderColor: "#23262B40" }} />
      <span className="shrink-0 tabular-nums">{right}</span>
    </div>
  );
}

function Receipt({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`drop-shadow-[0_6px_0_rgba(35,38,43,0.12)] ${className}`}>
      <Torn />
      <div className="px-5 py-4" style={{ background: C.paper }}>{children}</div>
      <Torn flip />
    </div>
  );
}

function Body({ d }: { d: HoyData }) {
  const target = d.sportFocus.calorieTarget;
  const eaten = Math.round(d.nutrition.calories);
  const left = target - eaten;
  const proteinOk = d.nutrition.proteinG >= d.sportFocus.proteinTargetG;
  const sodiumHigh = d.nutrition.sodiumMg > SODIUM_TARGET;
  const log = d.todayLog ?? {};
  const bp = d.latestBp;
  const date = new Date(`${d.today}T12:00:00`).toLocaleDateString("es-DO", { weekday: "long", day: "numeric", month: "long" });

  return (
    <>
      <Receipt>
        <div className="text-center">
          <p className="text-2xl font-bold">Cuenta del día</p>
          <p className="text-sm" style={{ color: C.faded }}>
            {date}, día {d.dayNumber} de 84
          </p>
        </div>

        <div className="mt-4 space-y-3 text-[15px]">
          {d.meals.length ? (
            d.meals.map((m) => (
              <div key={m.id}>
                <Line left={MEAL_LABEL[m.mealType] ?? m.mealType} right={`${fmt(m.calories)} kcal`} />
                <p className="truncate text-[13px]" style={{ color: C.faded }}>{m.description}</p>
              </div>
            ))
          ) : (
            <p style={{ color: C.faded }}>Todavía no has anotado comida hoy.</p>
          )}
        </div>

        <div className="my-4 border-t-2 border-dashed" style={{ borderColor: "#23262B55" }} />

        <div className="space-y-1.5 text-[15px]">
          <Line left="Comido" right={`${fmt(eaten)} kcal`} />
          <Line left="Presupuesto" right={`${fmt(target)} kcal`} />
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <span className="text-lg font-bold">{left >= 0 ? "Te quedan" : "Te pasaste"}</span>
          <span className="tabular-nums text-4xl font-bold" style={{ color: left >= 0 ? C.ink : C.red }}>
            {fmt(Math.abs(left))}
            <span className="ml-1 text-base">kcal</span>
          </span>
        </div>

        <div className="relative mt-4 space-y-1.5 text-[15px]">
          <Line left="Proteína" right={`${fmt(d.nutrition.proteinG)} / ${d.sportFocus.proteinTargetG} g`} />
          <Line left="Sodio" right={`${fmt(d.nutrition.sodiumMg)} mg`} color={sodiumHigh ? C.red : undefined} />
          {proteinOk || sodiumHigh ? (
            <span
              className="pointer-events-none absolute -right-1 -top-14 rotate-[-12deg] rounded-full border-[3px] px-3 py-2 text-center text-sm font-bold leading-tight"
              style={{ borderColor: sodiumHigh ? C.red : C.stamp, color: sodiumHigh ? C.red : C.stamp, opacity: 0.85 }}
            >
              {sodiumHigh ? "Sodio alto" : "Proteína cumplida"}
            </span>
          ) : null}
        </div>

        <Link
          href="/comida"
          className="mt-5 block rounded-md py-3 text-center font-bold focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ background: C.stamp, color: C.paper, outlineColor: C.stamp }}
        >
          Anotar comida con foto
        </Link>
      </Receipt>

      <div className="mt-6 grid grid-cols-[1.1fr_1fr] gap-4">
        <Receipt>
          <p className="font-bold">Movimiento</p>
          <div className="mt-2 space-y-1 text-[14px]">
            <p>{fmt(log.steps)} pasos</p>
            <p>{log.activeCalories != null ? `${fmt(log.activeCalories)} kcal activas` : "kcal activas —"}</p>
            <p>
              {d.workoutsWeek.done}/{d.workoutsWeek.target} sesiones
            </p>
            <p style={{ color: C.faded }}>Hoy: {d.hoyToca.title.toLowerCase()}</p>
          </div>
        </Receipt>
        <Receipt className="rotate-[1.5deg]">
          <p className="font-bold">Signos</p>
          <div className="mt-2 space-y-1 text-[14px]">
            <p style={{ color: bp && bp.flag !== "ok" ? C.red : undefined }}>{bp ? `${bp.systolic}/${bp.diastolic} presión` : "presión sin medir"}</p>
            <p>{log.sleepHours != null ? `${fmt1(log.sleepHours)} h sueño` : "sueño —"}</p>
            <p>{log.restingHr != null ? `${log.restingHr} lpm reposo` : "reposo —"}</p>
            <p>{d.progress.currentLb != null ? `${fmt1(d.progress.currentLb)} lb` : "peso —"}</p>
          </div>
        </Receipt>
      </div>

      <p className="mt-5 text-xs" style={{ color: C.ink }}>
        {d.health.lastSync
          ? `Salud al día: ${new Date(d.health.lastSync).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", hour: "numeric", minute: "2-digit", day: "numeric", month: "short" })}`
          : "Todavía no llegan datos de Salud."}
      </p>
    </>
  );
}

export function Cuenta() {
  const { data, error } = useHoy();
  return (
    <div className="min-h-dvh" style={{ background: C.wall, color: C.ink, fontFamily: "var(--font-courier), 'Courier New', monospace" }}>
      <main className="mx-auto max-w-md px-5 pb-28 pt-6">
        <SampleSwitcher current="cuenta" className="mb-4 flex gap-3 text-sm" />
        {error ? <p style={{ color: C.red }}>{error}</p> : null}
        {!data && !error ? <p>Sacando la cuenta…</p> : null}
        {data ? <Body d={data} /> : null}
      </main>
      <NavMuestra className="fixed inset-x-0 bottom-0 pb-[env(safe-area-inset-bottom)]" activeClass="font-bold" />
      <style>{`nav[aria-label="Secciones"]{background:${C.paper};border-top:2px dashed ${C.ink}55} nav[aria-label="Secciones"] [aria-current="page"]{color:${C.stamp}}`}</style>
    </div>
  );
}
