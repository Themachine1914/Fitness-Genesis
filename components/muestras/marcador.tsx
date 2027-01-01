"use client";

import { NavMuestra, SampleSwitcher } from "./nav-muestra";
import { fmt, fmt1, metric, planWeek, useHoy, type HoyData } from "./use-hoy";

/**
 * Muestra 2, "Marcador": the day as the scoreboard of a basketball court.
 * Big lit numbers for what you did against the target; the box score below.
 */
const C = {
  court: "#0F2744",
  board: "#0A1C33",
  bulb: "#FFF3D6",
  dim: "#FFF3D640",
  red: "#E5484D",
  green: "#3DD68C",
  wood: "#C98B4B",
};

const digits = { fontFamily: "var(--font-board), Impact, sans-serif" };

function Lit({ children, size = "3.4rem", color = C.bulb }: { children: React.ReactNode; size?: string; color?: string }) {
  return (
    <span className="tabular-nums leading-none" style={{ ...digits, fontSize: size, fontWeight: 900, color, textShadow: `0 0 18px ${color}55` }}>
      {children}
    </span>
  );
}

function Versus({ label, you, goal, unit, lowerIsBetter }: { label: string; you: number; goal: number; unit: string; lowerIsBetter?: boolean }) {
  const reached = lowerIsBetter ? you <= goal : you >= goal;
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2 py-3">
      <div className="text-right">
        <Lit size="2.6rem" color={reached ? C.green : C.bulb}>{fmt(you)}</Lit>
      </div>
      <div className="px-1 pb-1 text-center text-[13px]" style={{ color: C.dim, minWidth: "6.5rem" }}>
        {label}
        <span className="block text-[11px]">{unit}</span>
      </div>
      <div>
        <Lit size="2.6rem" color={C.dim}>{fmt(goal)}</Lit>
      </div>
    </div>
  );
}

function Body({ d }: { d: HoyData }) {
  const log = d.todayLog ?? {};
  const bp = d.latestBp;
  const vo2 = metric(d, "vo2_max");
  const week = planWeek(d.dayNumber);

  return (
    <>
      <section className="overflow-hidden rounded-2xl" style={{ background: C.board, boxShadow: `inset 0 0 0 3px #1D3A5F, inset 0 0 0 6px ${C.board}` }}>
        <div className="grid grid-cols-3 items-end px-4 pt-5 text-center">
          <div>
            <p className="text-xs" style={{ color: C.dim }}>Semana</p>
            <Lit size="2.2rem">
              {week}
              <span style={{ color: C.dim }}>/12</span>
            </Lit>
          </div>
          <div>
            <p className="text-xs" style={{ color: C.dim }}>Día</p>
            <Lit size="4.2rem" color={C.red}>{d.dayNumber}</Lit>
          </div>
          <div>
            <p className="text-xs" style={{ color: C.dim }}>Racha</p>
            <Lit size="2.2rem">{d.streak}</Lit>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-[1fr_auto_1fr] px-4 text-center text-sm" style={{ color: C.bulb }}>
          <span className="text-right font-semibold">Tú</span>
          <span style={{ minWidth: "6.5rem" }} />
          <span className="text-left font-semibold" style={{ color: C.dim }}>Meta</span>
        </div>
        <div className="divide-y px-4" style={{ borderColor: "#FFF3D61a" }}>
          <Versus label="Sesiones" unit="esta semana" you={d.workoutsWeek.done} goal={d.workoutsWeek.target} />
          <Versus label="Proteína" unit="gramos" you={Math.round(d.nutrition.proteinG)} goal={d.sportFocus.proteinTargetG} />
          <Versus label="Comida" unit="kcal" you={Math.round(d.nutrition.calories)} goal={d.sportFocus.calorieTarget} lowerIsBetter />
        </div>
        <div className="h-3" style={{ background: `repeating-linear-gradient(90deg, ${C.wood} 0 38px, #B97C3E 38px 40px)` }} />
      </section>

      <section className="mt-5 flex items-center justify-between gap-4 rounded-2xl px-4 py-4" style={{ background: "#16355C" }}>
        <div>
          <p className="text-sm" style={{ color: C.dim }}>Próxima jugada</p>
          <p className="text-3xl" style={{ ...digits, fontWeight: 800, color: C.bulb }}>{d.hoyToca.title}</p>
          <p className="text-sm" style={{ color: "#FFF3D6b3" }}>{d.hoyToca.window ?? d.hoyToca.hint}</p>
        </div>
        {d.todayWorkouts.length ? (
          <span className="rounded-full px-3 py-1 text-sm font-semibold" style={{ background: C.green, color: C.board }}>
            Hecho
          </span>
        ) : null}
      </section>

      <section className="mt-6">
        <h2 className="text-xl" style={{ ...digits, fontWeight: 800 }}>Estadísticas del juego</h2>
        <table className="mt-2 w-full text-[15px]">
          <tbody>
            {[
              ["Peso", d.progress.currentLb != null ? `${fmt1(d.progress.currentLb)} lb` : "—", d.progress.currentLb != null ? `−${fmt1(d.progress.lostLb)}` : ""],
              ["Pasos", fmt(log.steps), ""],
              ["Calorías activas", log.activeCalories != null ? `${fmt(log.activeCalories)} kcal` : "—", ""],
              ["Sueño", log.sleepHours != null ? `${fmt1(log.sleepHours)} h` : "—", d.sleep.avg != null ? `prom. ${fmt1(d.sleep.avg)}` : ""],
              ["Pulso en reposo", log.restingHr != null ? `${log.restingHr} lpm` : "—", ""],
              ["HRV", log.hrvMs != null ? `${log.hrvMs} ms` : "—", ""],
              ["Presión", bp ? `${bp.systolic}/${bp.diastolic}` : "sin medir", bp && bp.flag !== "ok" ? "alta" : ""],
              ...(vo2?.value != null ? [["VO₂ máx", fmt1(vo2.value), ""]] : []),
            ].map(([label, value, note]) => (
              <tr key={label} className="border-b" style={{ borderColor: "#FFF3D61a" }}>
                <th scope="row" className="py-2.5 text-left font-normal" style={{ color: "#FFF3D6b3" }}>{label}</th>
                <td className="py-2.5 text-right tabular-nums font-semibold">{value}</td>
                <td className="w-20 py-2.5 text-right text-sm tabular-nums" style={{ color: note === "alta" ? C.red : C.dim }}>{note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="mt-5 text-xs" style={{ color: C.dim }}>
        {d.health.lastSync
          ? `Salud actualizado ${new Date(d.health.lastSync).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", hour: "numeric", minute: "2-digit", day: "numeric", month: "short" })}`
          : "Todavía no llegan datos de Salud."}
      </p>
    </>
  );
}

export function Marcador() {
  const { data, error } = useHoy();
  return (
    <div className="min-h-dvh" style={{ background: C.court, color: C.bulb, fontFamily: "var(--font-body), system-ui, sans-serif" }}>
      <main className="mx-auto max-w-md px-4 pb-28 pt-6">
        <SampleSwitcher current="marcador" className="mb-4 flex gap-3 text-sm" />
        {error ? <p style={{ color: C.red }}>{error}</p> : null}
        {!data && !error ? <p style={{ color: C.dim }}>Prendiendo el marcador…</p> : null}
        {data ? <Body d={data} /> : null}
      </main>
      <NavMuestra className="fixed inset-x-0 bottom-0 pb-[env(safe-area-inset-bottom)]" activeClass="font-bold" />
      <style>{`nav[aria-label="Secciones"]{background:${C.board};border-top:3px solid ${C.wood}} nav[aria-label="Secciones"] [aria-current="page"]{color:${C.red}}`}</style>
    </div>
  );
}
