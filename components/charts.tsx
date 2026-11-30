"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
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

const tooltipStyle = {
  background: "#221c16",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 12,
  fontSize: 12,
};

export function WeightChart({ data }: { data: WeightPoint[] }) {
  if (!data.length) {
    return <EmptyChart text="Aún no hay pesajes. El primero ancla la curva." />;
  }
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="date" tick={{ fill: "#a89a8a", fontSize: 10 }} tickFormatter={shortDate} />
          <YAxis domain={["auto", "auto"]} tick={{ fill: "#a89a8a", fontSize: 10 }} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => String(l)} />
          <Legend wrapperStyle={{ fontSize: 11, color: "#cbbba8" }} />
          <Line type="monotone" dataKey="weight" name="Peso" stroke="#e4a35a" strokeWidth={2.4} dot={{ r: 3 }} connectNulls />
          <Line type="monotone" dataKey="goal" name="Meta 250" stroke="#f6eee4" strokeDasharray="4 4" dot={false} />
          <Line type="monotone" dataKey="pace1" name="1 lb/sem" stroke="#6fbf8a" strokeDasharray="3 3" dot={false} />
          <Line type="monotone" dataKey="pace15" name="1.5 lb/sem" stroke="#3f8f6b" strokeDasharray="2 6" dot={false} />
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
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="date" tick={{ fill: "#a89a8a", fontSize: 10 }} tickFormatter={shortDate} />
          <YAxis domain={[70, 190]} tick={{ fill: "#a89a8a", fontSize: 10 }} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 11, color: "#cbbba8" }} />
          <ReferenceLine y={130} stroke="#e4a35a" strokeDasharray="4 4" label={{ value: "130", fill: "#e4a35a", fontSize: 10 }} />
          <ReferenceLine y={80} stroke="#e4a35a" strokeDasharray="2 4" label={{ value: "80", fill: "#e4a35a", fontSize: 10 }} />
          <ReferenceLine y={140} stroke="#d45b4a" strokeDasharray="4 4" />
          <ReferenceLine y={90} stroke="#d45b4a" strokeDasharray="2 4" />
          <Line type="monotone" dataKey="systolic" name="Sistólica" stroke="#f0c48a" strokeWidth={2.2} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="diastolic" name="Diastólica" stroke="#8ec9b0" strokeWidth={2.2} dot={{ r: 3 }} />
        </LineChart>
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
