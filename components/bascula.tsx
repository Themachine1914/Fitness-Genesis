/**
 * The dial of an old enamel pharmacy scale: 300 lb on the left, 240 on the right,
 * a brass mark at the starting weight, a red one at the goal, and the needle on today's weight.
 */
const INK = "#1E2A24";
const DIAL = "#FBFCF9";
const NEEDLE = "#C8281E";
const BRASS = "#B08A3E";

/** The dial runs from a round number above the start weight to one below the goal. */
function scaleFor(start: number, goal: number) {
  const hi = Math.max(start, goal);
  const lo = Math.min(start, goal);
  const max = Math.ceil((hi + 10) / 10) * 10;
  const min = Math.max(0, Math.floor((lo - 10) / 10) * 10);
  const span = max - min;
  return { max, min, step: span > 80 ? 5 : 2, label: span > 80 ? 20 : 10 };
}

function angleFor(lb: number, min: number, max: number) {
  const t = Math.min(1, Math.max(0, (max - lb) / (max - min)));
  return Math.PI * (1 - t);
}

function point(angle: number, r: number, cx = 160, cy = 160) {
  return [cx + r * Math.cos(angle), cy - r * Math.sin(angle)] as const;
}

export function Dial({ current, start, goal }: { current: number | null; start: number; goal: number }) {
  const ticks = [];
  const scale = scaleFor(start, goal);
  const angleOf = (lb: number) => angleFor(lb, scale.min, scale.max);
  for (let lb = scale.min; lb <= scale.max; lb += scale.step) {
    const a = angleOf(lb);
    const major = lb % scale.label === 0;
    const [x1, y1] = point(a, major ? 118 : 126);
    const [x2, y2] = point(a, 136);
    ticks.push(<line key={lb} x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={major ? 2.2 : 1} strokeLinecap="round" />);
    if (major) {
      const [tx, ty] = point(a, 100);
      ticks.push(
        <text key={`t${lb}`} x={tx} y={ty + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill={INK} style={{ fontVariationSettings: "'wdth' 112" }}>
          {lb}
        </text>,
      );
    }
  }
  const [gx1, gy1] = point(angleOf(goal), 138);
  const [gx2, gy2] = point(angleOf(goal), 150);
  const [sx1, sy1] = point(angleOf(start), 138);
  const [sx2, sy2] = point(angleOf(start), 150);
  const needleAngle = angleOf(current ?? start);
  const [nx, ny] = point(needleAngle, 128);
  const [bx1, by1] = point(needleAngle + Math.PI / 2, 5);
  const [bx2, by2] = point(needleAngle - Math.PI / 2, 5);

  return (
    <svg viewBox="0 0 320 180" className="w-full" role="img" aria-label={current ? `Peso actual ${current} libras, meta ${goal}` : "Sin peso registrado"}>
      <path d="M 14 160 A 146 146 0 0 1 306 160" fill={DIAL} stroke={INK} strokeWidth="2" />
      {current != null && current > goal ? (
        <path
          d={`M ${point(angleOf(current), 142).join(" ")} A 142 142 0 0 1 ${point(angleOf(goal), 142).join(" ")}`}
          fill="none"
          stroke={BRASS}
          strokeWidth="6"
          opacity="0.55"
        />
      ) : null}
      {ticks}
      <line x1={sx1} y1={sy1} x2={sx2} y2={sy2} stroke={BRASS} strokeWidth="4" strokeLinecap="round" />
      <line x1={gx1} y1={gy1} x2={gx2} y2={gy2} stroke={NEEDLE} strokeWidth="4" strokeLinecap="round" />
      <polygon points={`${nx},${ny} ${bx1},${by1} ${bx2},${by2}`} fill={NEEDLE} className="bascula-needle" style={{ transformOrigin: "160px 160px" }} />
      <circle cx="160" cy="160" r="9" fill={INK} />
      <circle cx="160" cy="160" r="3" fill={DIAL} />
    </svg>
  );
}

export function TicketRow({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-[#1E2A2433] py-2.5">
      <dt className="text-stone-500">{label}</dt>
      <dd className={`wide tabular-nums font-semibold ${warn ? "text-[var(--needle)]" : ""}`}>{value}</dd>
    </div>
  );
}

const one = new Intl.NumberFormat("es-DO", { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("es-DO", { maximumFractionDigits: 0 });
export const f1 = (n: number | null | undefined) => (n == null ? "—" : one.format(n));
export const f0 = (n: number | null | undefined) => (n == null ? "—" : whole.format(n));

export function WeightHero({
  currentLb,
  startLb,
  goalLb,
  lostLb,
  remainingLb,
}: {
  currentLb: number | null;
  startLb: number;
  goalLb: number;
  lostLb: number;
  remainingLb: number;
}) {
  return (
    <section className="rounded-t-[999px] rounded-b-3xl bg-[var(--dial)] px-3 pb-5 pt-4 shadow-[inset_0_0_0_2px_var(--ink)]">
      <Dial current={currentLb} start={startLb} goal={goalLb} />
      <div className="-mt-2 text-center">
        <p className="leading-none tabular-nums" style={{ fontSize: "4.2rem", fontWeight: 800, fontVariationSettings: "'wdth' 125", letterSpacing: "-0.02em" }}>
          {currentLb != null ? f1(currentLb) : "—"}
          <span className="ml-1 text-xl font-semibold" style={{ fontVariationSettings: "'wdth' 100" }}>
            lb
          </span>
        </p>
        <p className="mt-2 text-[15px] text-stone-500">
          {currentLb != null
            ? `Bajaste ${f1(lostLb)} lb desde ${startLb}. Faltan ${f1(remainingLb)} para ${goalLb}.`
            : "Pésate hoy y la aguja se mueve sola."}
        </p>
      </div>
    </section>
  );
}
