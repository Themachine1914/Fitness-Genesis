"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type WeightPoint = {
  date: string;
  weight: number | null;
  goal: number;
  pace1: number;
  pace15: number;
};

type BpPoint = {
  date: string;
  systolic: number | null;
  diastolic: number | null;
};

type SleepPoint = {
  date: string;
  sleep: number | null;
  target: number;
};

type HeartPoint = {
  date: string;
  restingHr: number | null;
  hrvMs: number | null;
};

type WeekPoint = {
  label: string;
  sessions: number;
  target: number;
};

const tooltipStyle = {
  background: "#fbfcf9",
  border: "1px solid rgba(30,42,36,0.15)",
  borderRadius: 12,
  fontSize: 12,
};

const axisTick = { fill: "#56655c", fontSize: 10 };
const legendStyle = { fontSize: 11, color: "#46554c" };

export function WeightChart({ data }: { data: WeightPoint[] }) {
  if (!data.some((d) => d.weight != null)) {
    return <EmptyChart text="Aún no hay pesajes. El primero ancla la curva hacia 250 lb." />;
  }
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="rgba(30,42,36,0.1)" vertical={false} />
          <XAxis dataKey="date" tick={axisTick} tickFormatter={shortDate} minTickGap={24} />
          <YAxis domain={["auto", "auto"]} tick={axisTick} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => String(l)} />
          <Legend wrapperStyle={legendStyle} />
          <Line type="monotone" dataKey="weight" name="Peso" stroke="#b08a3e" strokeWidth={2.4} dot={{ r: 3 }} connectNulls />
          <Line type="monotone" dataKey="goal" name="Meta 250" stroke="#1e2a24" strokeDasharray="4 4" dot={false} />
          <Line type="monotone" dataKey="pace1" name="1 lb/sem" stroke="#2e8b57" strokeDasharray="3 3" dot={false} />
          <Line type="monotone" dataKey="pace15" name="1.5 lb/sem" stroke="#145c39" strokeDasharray="2 6" dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BpChart({ data }: { data: BpPoint[] }) {
  if (!data.length) {
    return <EmptyChart text="Registra la presión de la mañana para ver la tendencia." />;
  }
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="rgba(30,42,36,0.1)" vertical={false} />
          <XAxis dataKey="date" tick={axisTick} tickFormatter={shortDate} minTickGap={24} />
          <YAxis domain={[70, 190]} tick={axisTick} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={legendStyle} />
          <ReferenceArea y1={80} y2={90} fill="#b08a3e" fillOpacity={0.12} />
          <ReferenceArea y1={130} y2={140} fill="#b08a3e" fillOpacity={0.12} />
          <ReferenceArea y1={90} y2={120} fill="#c8281e" fillOpacity={0.1} />
          <ReferenceArea y1={140} y2={180} fill="#c8281e" fillOpacity={0.1} />
          <ReferenceLine y={130} stroke="#b08a3e" strokeDasharray="4 4" label={{ value: "130", fill: "#b08a3e", fontSize: 10 }} />
          <ReferenceLine y={80} stroke="#b08a3e" strokeDasharray="2 4" label={{ value: "80", fill: "#b08a3e", fontSize: 10 }} />
          <ReferenceLine y={140} stroke="#c8281e" strokeDasharray="4 4" />
          <ReferenceLine y={90} stroke="#c8281e" strokeDasharray="2 4" />
          <Line type="monotone" dataKey="systolic" name="Sistólica" stroke="#b08a3e" strokeWidth={2.2} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="diastolic" name="Diastólica" stroke="#2e8b57" strokeWidth={2.2} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SleepChart({ data }: { data: SleepPoint[] }) {
  if (!data.some((d) => d.sleep != null)) {
    return <EmptyChart text="Añade horas de sueño (Watch o a mano) para verlas vs. 7 h." />;
  }
  const target = data[0]?.target ?? 7;
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="rgba(30,42,36,0.1)" vertical={false} />
          <XAxis dataKey="date" tick={axisTick} tickFormatter={shortDate} minTickGap={24} />
          <YAxis domain={[0, 12]} tick={axisTick} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={legendStyle} />
          <ReferenceArea y1={target} y2={12} fill="#2e8b57" fillOpacity={0.08} />
          <ReferenceLine y={target} stroke="#2e8b57" strokeDasharray="4 4" label={{ value: `${target} h`, fill: "#2e8b57", fontSize: 10 }} />
          <Line type="monotone" dataKey="sleep" name="Sueño" stroke="#2f5d8a" strokeWidth={2.2} dot={{ r: 3 }} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HeartChart({ data }: { data: HeartPoint[] }) {
  if (!data.some((d) => d.restingHr != null || d.hrvMs != null)) {
    return <EmptyChart text="FC en reposo y HRV entran por el atajo de Salud o el registro." />;
  }
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="rgba(30,42,36,0.1)" vertical={false} />
          <XAxis dataKey="date" tick={axisTick} tickFormatter={shortDate} minTickGap={24} />
          <YAxis yAxisId="hr" domain={[40, 100]} tick={axisTick} />
          <YAxis yAxisId="hrv" orientation="right" domain={[0, 120]} tick={axisTick} width={32} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={legendStyle} />
          <Line
            yAxisId="hr"
            type="monotone"
            dataKey="restingHr"
            name="FC reposo"
            stroke="#c8281e"
            strokeWidth={2.2}
            dot={{ r: 3 }}
            connectNulls
          />
          <Line
            yAxisId="hrv"
            type="monotone"
            dataKey="hrvMs"
            name="HRV ms"
            stroke="#5a4fa0"
            strokeWidth={2.2}
            dot={{ r: 3 }}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SessionsChart({ data }: { data: WeekPoint[] }) {
  if (!data.length) {
    return <EmptyChart text="Las sesiones de la semana aparecen aquí. Meta: 3 (Lun/Mié/Vie)." />;
  }
  const target = data[0]?.target ?? 3;
  return (
    <div className="h-48 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="rgba(30,42,36,0.1)" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} />
          <YAxis allowDecimals={false} domain={[0, Math.max(target + 1, 4)]} tick={axisTick} />
          <Tooltip contentStyle={tooltipStyle} />
          <ReferenceLine y={target} stroke="#b08a3e" strokeDasharray="4 4" />
          <Bar dataKey="sessions" name="Sesiones" fill="#b08a3e" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function shortDate(value: string) {
  const parts = value.split("-");
  return `${parts[2]}/${parts[1]}`;
}

function EmptyChart({ text }: { text: string }) {
  return (
    <div className="flex h-40 items-center justify-center rounded-2xl border border-dashed border-white/10 px-6 text-center text-sm text-stone-400">
      {text}
    </div>
  );
}
