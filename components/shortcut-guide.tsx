"use client";

import type { ReactNode } from "react";

const SAMPLE = `{
  "date": "2026-11-30",
  "weight_lb": 290,
  "waist_in": 46.5,
  "steps": 8421,
  "active_calories": 387,
  "resting_hr": 64,
  "hrv_ms": 38,
  "sleep_hours": 6.8,
  "bedtime": "22:40",
  "blood_pressure": {
    "systolic": 134,
    "diastolic": 86,
    "pulse": 68
  },
  "workouts": [
    {
      "id": "healthkit-uuid-opcional",
      "sport": "gym",
      "type": "Traditional Strength Training",
      "duration_min": 48,
      "avg_hr": 118,
      "rpe": 7,
      "start": "2026-11-30T05:32:00-04:00"
    },
    {
      "sport": "cycling",
      "type": "Indoor Cycle",
      "duration_min": 40,
      "distance_km": 18.4,
      "speed_kmh": 27.6,
      "avg_hr": 132,
      "indoor": true
    }
  ]
}`;

export function ShortcutGuide({ origin }: { origin: string }) {
  const url = `${origin}/api/ingest`;

  return (
    <div className="space-y-5 text-[15px] leading-relaxed">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400/80">Apple Watch · iPhone</p>
        <h1 className="font-serif mt-2 text-3xl">Configurar atajo</h1>
        <p className="mt-1 text-sm text-stone-400">
          Un atajo lee Salud y envía el JSON a Bitácora. Corre cada mañana por Automatización. Incluye el deporte (`sport`) o el tipo de Apple Health (`type`) y el servidor lo clasifica.
        </p>
      </header>

      <section className="rounded-3xl border border-white/8 bg-white/4 p-4 space-y-2">
        <h2 className="font-medium">Endpoint</h2>
        <code className="block break-all rounded-2xl bg-black/40 p-3 text-xs text-amber-100">{url}</code>
        <p className="text-sm text-stone-400">
          Cabecera: <code className="text-stone-200">Authorization: Bearer TU_INGEST_TOKEN</code>
        </p>
        <p className="text-sm text-stone-400">Si envías el mismo día otra vez, se actualiza (no duplica). Los entrenamientos con el mismo <code>id</code> se reemplazan.</p>
      </section>

      <ol className="space-y-4">
        <Step n={1} title="Abrir Atajos">
          En el iPhone, abre la app Atajos y crea un atajo nuevo. Nombre: <strong>Bitácora Salud</strong>.
        </Step>
        <Step n={2} title="Pedir permiso de Salud">
          Añade acciones <em>Find Health Samples</em> / Buscar muestras de Salud para hoy:
          <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-300">
            <li>Pasos (suma del día)</li>
            <li>Energía activa (kcal)</li>
            <li>Frecuencia cardíaca en reposo (promedio)</li>
            <li>Variabilidad de la FC / HRV (RMSSD, ms)</li>
            <li>Análisis del sueño (horas dormidas y hora de acostarte)</li>
            <li>Peso corporal</li>
            <li>Presión arterial sistólica y diastólica, y pulso (mañana)</li>
            <li>Entrenamientos</li>
          </ul>
          Filtro: <em>Fecha de inicio es hoy</em>. Concede lectura a Atajos cuando iOS lo pida.
        </Step>
        <Step n={3} title="Armar el JSON">
          Usa <em>Texto</em> o <em>Dictionary</em> + <em>Get Dictionary from Input</em> para construir exactamente esta forma. Las claves en inglés son las que espera el servidor. Campos vacíos se pueden omitir.
        </Step>
        <Step n={4} title="Enviar por HTTPS">
          Acción <em>Get Contents of URL</em>:
          <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-300">
            <li>URL: la de arriba</li>
            <li>Método: POST</li>
            <li>Headers: Authorization = Bearer … y Content-Type = application/json</li>
            <li>Cuerpo: el JSON</li>
          </ul>
        </Step>
        <Step n={5} title="Automatización diaria">
          En Automatización: a la hora que termines de entrenar, o al cerrar el anillo de ejercicio. Ejecutar el atajo. Puedes desactivar “Preguntar al ejecutar”.
        </Step>
      </ol>

      <section className="rounded-3xl border border-white/8 bg-white/4 p-4">
        <h2 className="font-medium">Forma exacta del JSON</h2>
        <pre className="mt-3 overflow-x-auto rounded-2xl bg-black/40 p-3 text-[11px] leading-snug text-emerald-100">
          {SAMPLE}
        </pre>
      </section>

      <section className="rounded-3xl border border-white/8 bg-white/4 p-4 space-y-2">
        <h2 className="font-medium">Probar con curl</h2>
        <pre className="overflow-x-auto rounded-2xl bg-black/40 p-3 text-[11px] text-amber-100">{`curl -X POST ${url} \\
  -H "Authorization: Bearer $INGEST_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '${SAMPLE.replaceAll("\n", "")}'`}</pre>
        <p className="text-sm text-stone-400">
          El coach lee un resumen con{" "}
          <code className="text-stone-200">GET {origin}/api/summary?days=7</code> y el mismo Bearer.
        </p>
      </section>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="rounded-3xl border border-white/8 bg-white/4 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-400/80">Paso {n}</p>
      <h3 className="mt-1 font-medium">{title}</h3>
      <div className="mt-2 text-stone-300">{children}</div>
    </li>
  );
}
