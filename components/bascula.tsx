import type { ReactNode } from "react";

/** Which of the seven segments (a top, b/c right, d bottom, e/f left, g middle) light up for each character. */
const SEGMENTS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  "-": "g",
  " ": "",
};

/** One digit is 40 × 76, drawn with 9-wide bars and pointed ends. */
const SHAPES: Record<string, string> = {
  a: "6,4.5 10.5,0 29.5,0 34,4.5 29.5,9 10.5,9",
  g: "6,38 10.5,33.5 29.5,33.5 34,38 29.5,42.5 10.5,42.5",
  d: "6,71.5 10.5,67 29.5,67 34,71.5 29.5,76 10.5,76",
  f: "4.5,6 9,10.5 9,32 4.5,36.5 0,32 0,10.5",
  b: "35.5,6 40,10.5 40,32 35.5,36.5 31,32 31,10.5",
  e: "4.5,39.5 9,44 9,65.5 4.5,70 0,65.5 0,44",
  c: "35.5,39.5 40,44 40,65.5 35.5,70 31,65.5 31,44",
};

/** The display of a digital scale: three digits and a tenth. Without a weight it shows dashes. */
export function WeightDisplay({ lb }: { lb: number | null }) {
  const text = lb == null ? "----" : lb.toFixed(1).replace(".", "").padStart(4, " ");
  const x = [0, 52, 104, 168];
  return (
    <svg
      viewBox="0 0 242 76"
      className="mx-auto block w-full max-w-[15.5rem] overflow-visible"
      role="img"
      aria-label={lb == null ? "Sin peso anotado" : `Peso actual, ${f1(lb)} libras`}
    >
      <g transform="translate(6 0) skewX(-5)" fill="var(--ink)">
        {[...text].map((ch, i) => (
          <g key={i} transform={`translate(${x[i]} 0)`}>
            {Object.entries(SHAPES).map(([id, points]) => (
              <polygon key={id} points={points} opacity={SEGMENTS[ch]?.includes(id) ? 1 : 0.06} />
            ))}
          </g>
        ))}
        <rect x="151.5" y="67" width="9" height="9" rx="1.5" opacity={lb == null ? 0.06 : 1} />
      </g>
      <text x="220" y="76" fontSize="24" fontWeight="700" fill="var(--ink)">
        lb
      </text>
    </svg>
  );
}

/** From the starting weight to the goal: the dark part is done, the red mark is the goal. */
function GoalTrack({ start, goal, pct }: { start: number; goal: number; pct: number }) {
  return (
    <div className="mt-4">
      <div className="relative h-2.5 rounded-full bg-[#dfe9e3]" role="img" aria-label={`${pct} % del camino a la meta`}>
        <div className="h-full rounded-full bg-[var(--ink)]" style={{ width: `${pct}%` }} />
        <span className="absolute -top-1 right-0 h-[1.125rem] w-1 rounded-full bg-[var(--needle)]" />
      </div>
      <div className="mt-1.5 flex justify-between text-[13px] tabular-nums text-[var(--muted)]">
        <span>Empezaste en {f1(start)}</span>
        <span>Meta {f1(goal)}</span>
      </div>
    </div>
  );
}

export function TicketRow({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-[#1E2A2433] py-2.5">
      <dt className="text-stone-500">{label}</dt>
      <dd className={`wide tabular-nums font-semibold ${warn ? "text-rose-300" : ""}`}>{value}</dd>
    </div>
  );
}

const one = new Intl.NumberFormat("es-DO", { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("es-DO", { maximumFractionDigits: 0 });
export const f1 = (n: number | null | undefined) => (n == null ? "—" : one.format(n));
export const f0 = (n: number | null | undefined) => (n == null ? "—" : whole.format(n));

function weightLine(current: number, start: number, goal: number, lost: number, remaining: number) {
  const change = lost > 0 ? `Bajaste ${f1(lost)} lb` : lost < 0 ? `Subiste ${f1(-lost)} lb` : "Igual que al empezar";
  if (goal >= start) return `${change}.`;
  return current <= goal ? `${change}. Llegaste a tu meta.` : `${change}, te faltan ${f1(remaining)}.`;
}

/** The scale. `children` is the place for the weigh-in button, under the reading. */
export function WeightHero({
  currentLb,
  startLb,
  goalLb,
  lostLb,
  remainingLb,
  pct,
  children,
}: {
  currentLb: number | null;
  startLb: number;
  goalLb: number;
  lostLb: number;
  remainingLb: number;
  pct: number;
  children?: ReactNode;
}) {
  return (
    <section aria-label="Tu peso" className="rounded-3xl bg-[var(--dial)] p-5 shadow-[inset_0_0_0_2px_var(--ink)]">
      <div className="rounded-2xl bg-[#cfdccb] px-4 py-6 shadow-[inset_0_2px_5px_rgba(30,42,36,0.28)]">
        <WeightDisplay lb={currentLb} />
      </div>
      <GoalTrack start={startLb} goal={goalLb} pct={pct} />
      <p className="mt-3 text-center text-[17px] font-semibold">
        {currentLb != null ? weightLine(currentLb, startLb, goalLb, lostLb, remainingLb) : "Todavía no te has pesado."}
      </p>
      {children ? <div className="mt-3 text-center">{children}</div> : null}
    </section>
  );
}
