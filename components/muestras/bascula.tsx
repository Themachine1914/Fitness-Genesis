"use client";

import { NavMuestra, SampleSwitcher } from "./nav-muestra";
import { fmt, fmt1, metric, planWeek, useHoy, type HoyData } from "./use-hoy";

/**
 * Muestra 1, "Báscula": the weight is the hero, drawn as the dial of an old
 * enamel pharmacy scale. Everything else reads like the ticket it prints.
 */
const C = {
  enamel: "#D8E8DF",
  dial: "#FBFCF9",
  ink: "#1E2A24",
  needle: "#C8281E",
  brass: "#B08A3E",
  muted: "#5F6F66",
};

const SCALE_MAX = 300;
const SCALE_MIN = 240;

function angleFor(lb: number) {
  const t = Math.min(1, Math.max(0, (SCALE_MAX - lb) / (SCALE_MAX - SCALE_MIN)));
  return Math.PI * (1 - t); // 180° at 300 lb, 0° at 240 lb
}

function point(angle: number, r: number, cx = 160, cy = 160) {
  return [cx + r * Math.cos(angle), cy - r * Math.sin(angle)] as const;
}

function Dial({ current, start, goal }: { current: number | null; start: number; goal: number }) {
  const ticks = [];
  for (let lb = SCALE_MIN; lb <= SCALE_MAX; lb += 2) {
    const a = angleFor(lb);
    const major = lb % 10 === 0;
    const [x1, y1] = point(a, major ? 118 : 126);
    const [x2, y2] = point(a, 136);
    ticks.push(
      <line key={lb} x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.ink} strokeWidth={major ? 2.2 : 1} strokeLinecap="round" />,
    );
    if (major) {
      const [tx, ty] = point(a, 100);
      ticks.push(
        <text key={`t${lb}`} x={tx} y={ty + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill={C.ink} style={{ fontVariationSettings: "'wdth' 112" }}>
          {lb}
        </text>,
      );
    }
  }
  const [gx1, gy1] = point(angleFor(goal), 138);
  const [gx2, gy2] = point(angleFor(goal), 150);
  const [sx1, sy1] = point(angleFor(start), 138);
  const [sx2, sy2] = point(angleFor(start), 150);
  const needleAngle = angleFor(current ?? start);
  const [nx, ny] = point(needleAngle, 128);
  const [bx1, by1] = point(needleAngle + Math.PI / 2, 5);
  const [bx2, by2] = point(needleAngle - Math.PI / 2, 5);

  return (
    <svg viewBox="0 0 320 180" className="w-full" role="img" aria-label={current ? `Peso actual ${current} libras, meta ${goal}` : "Sin peso registrado"}>
      <path d="M 14 160 A 146 146 0 0 1 306 160" fill={C.dial} stroke={C.ink} strokeWidth="2" />
      {/* the stretch still to go, from today's weight to the goal */}
      {current != null ? (
        <path
          d={`M ${point(angleFor(current), 142).join(" ")} A 142 142 0 0 1 ${point(angleFor(goal), 142).join(" ")}`}
          fill="none"
          stroke={C.brass}
          strokeWidth="6"
          opacity="0.55"
        />
      ) : null}
      {ticks}
      <line x1={sx1} y1={sy1} x2={sx2} y2={sy2} stroke={C.brass} strokeWidth="4" strokeLinecap="round" />
      <line x1={gx1} y1={gy1} x2={gx2} y2={gy2} stroke={C.needle} strokeWidth="4" strokeLinecap="round" />
      <polygon points={`${nx},${ny} ${bx1},${by1} ${bx2},${by2}`} fill={C.needle} className="bascula-needle" style={{ transformOrigin: "160px 160px" }} />
      <circle cx="160" cy="160" r="9" fill={C.ink} />
      <circle cx="160" cy="160" r="3" fill={C.dial} />
    </svg>
  );
}

function TicketRow({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed py-2.5" style={{ borderColor: "#1E2A2433" }}>
      <dt style={{ color: C.muted }}>{label}</dt>
      <dd className="tabular-nums font-semibold" style={{ color: warn ? C.needle : C.ink, fontVariationSettings: "'wdth' 110" }}>
        {value}
      </dd>
    </div>
  );
}

function Body({ d }: { d: HoyData }) {
  const p = d.progress;
  const log = d.todayLog ?? {};
  const vo2 = metric(d, "vo2_max");
  const bp = d.latestBp;
  const eaten = d.nutrition.calories;
  const target = d.sportFocus.calorieTarget;
  const fill = Math.min(100, Math.round((eaten / Math.max(1, target)) * 100));
  const over = eaten > target;

  return (
    <>
      <p className="text-sm" style={{ color: C.muted }}>
        Día {d.dayNumber} de 84, semana {planWeek(d.dayNumber)}
      </p>

      <section className="mt-3 rounded-t-[999px] rounded-b-3xl px-3 pt-4 pb-5" style={{ background: C.dial, boxShadow: `inset 0 0 0 2px ${C.ink}` }}>
        <Dial current={p.currentLb} start={p.startLb} goal={p.goalLb} />
        <div className="-mt-2 text-center">
          <p className="leading-none tabular-nums" style={{ fontSize: "4.2rem", fontWeight: 800, fontVariationSettings: "'wdth' 125", letterSpacing: "-0.02em" }}>
            {p.currentLb != null ? fmt1(p.currentLb) : "—"}
            <span className="ml-1 text-xl font-semibold" style={{ fontVariationSettings: "'wdth' 100" }}>lb</span>
          </p>
          <p className="mt-2 text-[15px]" style={{ color: C.muted }}>
            {p.currentLb != null
              ? `Bajaste ${fmt1(p.lostLb)} lb desde ${p.startLb}. Faltan ${fmt1(p.remainingLb)} para ${p.goalLb}.`
              : "Pésate hoy y la aguja se mueve sola."}
          </p>
        </div>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-bold" style={{ fontVariationSettings: "'wdth' 112" }}>Lectura de hoy</h2>
        <dl className="mt-1 text-[15px]">
          <TicketRow
            label="Presión"
            value={bp ? `${bp.systolic}/${bp.diastolic}${bp.date !== d.today ? ` (${bp.date.slice(8)}/${bp.date.slice(5, 7)})` : ""}` : "sin medir"}
            warn={bp?.flag !== undefined && bp.flag !== "ok"}
          />
          <TicketRow label="Sueño" value={log.sleepHours != null ? `${fmt1(log.sleepHours)} h${log.bedtime ? `, te acostaste ${log.bedtime}` : ""}` : "—"} />
          <TicketRow label="Pasos" value={fmt(log.steps)} />
          <TicketRow label="Calorías activas" value={log.activeCalories != null ? `${fmt(log.activeCalories)} kcal` : "—"} />
          <TicketRow label="Pulso en reposo" value={log.restingHr != null ? `${log.restingHr} lpm` : "—"} />
          <TicketRow label="Variabilidad (HRV)" value={log.hrvMs != null ? `${log.hrvMs} ms` : "—"} />
          {vo2?.value != null ? <TicketRow label="VO₂ máx" value={fmt1(vo2.value)} /> : null}
        </dl>
      </section>

      <section className="mt-6 rounded-3xl p-4" style={{ background: C.dial }}>
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold" style={{ fontVariationSettings: "'wdth' 112" }}>Comida</h2>
          <p className="tabular-nums text-sm" style={{ color: over ? C.needle : C.muted }}>
            {over ? `${fmt(eaten - target)} kcal de más` : `te quedan ${fmt(target - eaten)} kcal`}
          </p>
        </div>
        <div className="mt-3 h-3 rounded-full" style={{ background: "#1E2A2414" }}>
          <div className="h-3 rounded-full" style={{ width: `${fill}%`, background: over ? C.needle : C.ink }} />
        </div>
        <p className="mt-2 tabular-nums text-sm" style={{ color: C.muted }}>
          {fmt(eaten)} de {fmt(target)} kcal, proteína {fmt(d.nutrition.proteinG)} de {d.sportFocus.proteinTargetG} g
        </p>
      </section>

      <section className="mt-4 rounded-3xl p-4" style={{ background: C.ink, color: C.dial }}>
        <p className="text-sm opacity-70">Hoy toca</p>
        <p className="mt-0.5 text-2xl font-extrabold" style={{ fontVariationSettings: "'wdth' 118" }}>
          {d.hoyToca.title}
          {d.hoyToca.window ? <span className="ml-2 text-base font-semibold opacity-80">{d.hoyToca.window}</span> : null}
        </p>
        <p className="mt-1 text-sm opacity-80">
          {d.workoutsWeek.done} de {d.workoutsWeek.target} sesiones esta semana
        </p>
      </section>

      <p className="mt-5 text-xs" style={{ color: C.muted }}>
        {d.health.lastSync
          ? `Última lectura de Salud: ${new Date(d.health.lastSync).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", hour: "numeric", minute: "2-digit", day: "numeric", month: "short" })}`
          : "Todavía no llegan datos de Salud."}
      </p>
    </>
  );
}

export function Bascula() {
  const { data, error } = useHoy();
  return (
    <div className="min-h-dvh" style={{ background: C.enamel, color: C.ink, fontFamily: "var(--font-archivo), system-ui, sans-serif" }}>
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          .bascula-needle { animation: bascula-swing 1.1s cubic-bezier(.3,1.6,.5,1) both; }
          @keyframes bascula-swing { from { transform: rotate(-70deg); } to { transform: rotate(0deg); } }
        }
      `}</style>
      <main className="mx-auto max-w-md px-5 pb-28 pt-6">
        <SampleSwitcher current="bascula" className="mb-4 flex gap-3 text-sm" />
        {error ? <p style={{ color: C.needle }}>{error}</p> : null}
        {!data && !error ? <p style={{ color: C.muted }}>Pesando…</p> : null}
        {data ? <Body d={data} /> : null}
      </main>
      <NavMuestra className="fixed inset-x-0 bottom-0 border-t-2 pb-[env(safe-area-inset-bottom)]" activeClass="font-bold underline underline-offset-4" />
      <style>{`nav[aria-label="Secciones"]{background:${C.enamel};border-color:${C.ink}}`}</style>
    </div>
  );
}
