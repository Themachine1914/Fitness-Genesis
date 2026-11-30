"use client";

import type { ReactNode } from "react";

const SAMPLE_WALK = `{
  "date": "2026-11-30",
  "steps": 8421,
  "workout_type": "Caminata",
  "workout_start": "2026-11-30T07:08:00-04:00",
  "workout_end": "2026-11-30T07:34:00-04:00",
  "workout_duration": "26:10",
  "workout_distance": "2,19 km",
  "workout_kcal": "180",
  "workout_avg_hr": "118"
}`;

const SAMPLE_ARRAY = `{
  "date": "2026-11-30",
  "steps": 8421,
  "workouts": [
    {
      "type": "Caminata",
      "start": "2026-11-30T07:08:00-04:00",
      "end": "2026-11-30T07:34:00-04:00",
      "duration_s": 1570,
      "distance_km": 2.19,
      "active_kcal": 180,
      "avg_hr": 118,
      "max_hr": 142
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
          El atajo <strong>Bitácora Salud</strong> corre al terminar un entrenamiento del Watch. Suma los pasos del día y manda la última sesión (tipo, inicio, duración, distancia, kcal, FC).
        </p>
      </header>

      <section className="rounded-3xl border border-white/8 bg-white/4 p-4 space-y-2">
        <h2 className="font-medium">Endpoint</h2>
        <code className="block break-all rounded-2xl bg-black/40 p-3 text-xs text-amber-100">{url}</code>
        <p className="text-sm text-stone-400">
          Cabecera: <code className="text-stone-200">Authorization: Bearer TU_INGEST_TOKEN</code>
        </p>
        <p className="text-sm text-stone-400">
          Si el atajo corre otra vez, no duplica: se identifica por la hora de inicio (<code>workout_start</code> / <code>start</code>).
        </p>
      </section>

      <section className="rounded-3xl border border-amber-400/25 bg-amber-400/8 p-4 space-y-2">
        <h2 className="font-medium">Claves que debe mandar el Watch</h2>
        <p className="text-sm text-stone-300">
          Lo más fácil en Atajos: un diccionario plano (no intentes serializar el objeto Entrenamiento de Salud; iOS lo manda feo).
        </p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-stone-300">
          <li>
            <code>workout_type</code> — Tipo (Caminata, Caminar, Walking, Outdoor Walk…)
          </li>
          <li>
            <code>workout_start</code> — Fecha de inicio (ISO o “30 nov 2026, 7:08 a. m.”)
          </li>
          <li>
            <code>workout_end</code> — Fecha de finalización (opcional; sirve para calcular duración)
          </li>
          <li>
            <code>workout_duration</code> — Duración (“26:10”, “1570 s”, 26.2)
          </li>
          <li>
            <code>workout_distance</code> — Distancia (“2,19 km” o metros)
          </li>
          <li>
            <code>workout_kcal</code> — Energía activa
          </li>
          <li>
            <code>workout_avg_hr</code> — FC promedio
          </li>
        </ul>
        <p className="text-sm text-stone-400">
          Alternativa: array <code>workouts: [{`{ type, start, end, duration_min|duration_s, distance_km|distance_m, active_kcal, avg_hr, max_hr }`}]</code>
        </p>
      </section>

      <ol className="space-y-4">
        <Step n={1} title="Abrir Atajos (iOS 27)">
          En el iPhone, app <strong>Atajos</strong> → atajo <strong>Bitácora Salud</strong> (el que ya POSTea pasos). Vamos a añadir el entrenamiento del Watch al mismo diccionario del POST.
        </Step>
        <Step n={2} title="Buscar entrenamientos">
          Añade <em>Buscar entrenamientos de Salud</em> / <em>Find Workouts</em>:
          <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-300">
            <li>Ordenar por: <strong>Fecha de finalización</strong>, más reciente primero</li>
            <li>Límite: <strong>1</strong></li>
            <li>Filtro opcional: Fecha de inicio es hoy</li>
          </ul>
        </Step>
        <Step n={3} title="Obtener detalles de Entrenamiento">
          Añade <em>Obtener detalles de Entrenamiento</em> sobre ese resultado (el último). Extrae:
          <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-300">
            <li>Tipo</li>
            <li>Fecha de inicio</li>
            <li>Fecha de finalización</li>
            <li>Duración</li>
            <li>Distancia</li>
            <li>Energía activa</li>
            <li>Frecuencia cardíaca promedio</li>
          </ul>
          Cada detalle es un valor suelto (texto/número/fecha), no el objeto entero.
        </Step>
        <Step n={4} title="Meterlo en el diccionario del POST">
          En el diccionario que ya usas para el cuerpo JSON, añade claves (texto) y pega las variables de los detalles:
          <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-300">
            <li>
              <code>workout_type</code> → Tipo
            </li>
            <li>
              <code>workout_start</code> → Fecha de inicio
            </li>
            <li>
              <code>workout_end</code> → Fecha de finalización
            </li>
            <li>
              <code>workout_duration</code> → Duración
            </li>
            <li>
              <code>workout_distance</code> → Distancia
            </li>
            <li>
              <code>workout_kcal</code> → Energía activa
            </li>
            <li>
              <code>workout_avg_hr</code> → FC promedio
            </li>
          </ul>
          Deja <code>steps</code> y el resto como están. No pongas el entrenamiento crudo en <code>workouts</code>.
        </Step>
        <Step n={5} title="POST igual que ahora">
          <em>Obtener contenido de URL</em>: POST {url}, cabecera Authorization Bearer, Content-Type application/json, cuerpo = el diccionario. Automatización: “Cuando un entrenamiento termina”.
        </Step>
      </ol>

      <section className="rounded-3xl border border-white/8 bg-white/4 p-4">
        <h2 className="font-medium">Cuerpo plano (recomendado para Atajos)</h2>
        <pre className="mt-3 overflow-x-auto rounded-2xl bg-black/40 p-3 text-[11px] leading-snug text-emerald-100">
          {SAMPLE_WALK}
        </pre>
      </section>

      <section className="rounded-3xl border border-white/8 bg-white/4 p-4">
        <h2 className="font-medium">Cuerpo con array (si ya serializas JSON)</h2>
        <pre className="mt-3 overflow-x-auto rounded-2xl bg-black/40 p-3 text-[11px] leading-snug text-emerald-100">
          {SAMPLE_ARRAY}
        </pre>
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
