# Bitácora · Genesis

App web (español, móvil primero) para que Genesis registre y sincronice su plan de 12 semanas (30 nov 2026 – 21 feb 2027): peso 290 → 250 lb, hipertensión con medicación diaria, 2 650 kcal y 190 g de proteína. El entrenamiento es **agnóstico al deporte** (gym, caminata, carrera, bici/rodillo, natación, triatlón, basket, pádel, otro); el foco activo se cambia en el tablero.

El coach de IA lee `GET /api/summary`. El Apple Watch entra por un atajo de iOS hacia `POST /api/ingest`. **Foto de comida** estima macros (incluye platos dominicanos) y sustituye a MyFitnessPal.

## Qué incluye

- Registro diario: peso, cintura, presión, sueño, pasos, calorías activas, FC en reposo, sesiones por deporte (distancia, ritmo/velocidad, vueltas, duración, FC, RPE), alcohol, kcal/proteína, ánimo, estrés, notas
- Foco de deporte activo (cambiable) + meta de sesiones/semana
- Atajo de Apple Salud → HTTPS con Bearer token, upserts idempotentes por fecha
- Tablero: peso vs. meta y ritmo 1–1.5 lb/sem, presión con líneas 130/80 y 140/90, sueño, sesiones vs. meta, alcohol, racha «nunca fallar dos veces»
- Foto de comida: visión (AI SDK + AI Gateway) + 2–3 preguntas de aclaración
- Auth de un solo usuario (contraseña en env)

Esto **no es consejo médico**. Lecturas ≥180/120 muestran «consulta a tu médico». Las fotos son estimaciones aproximadas.

## Arranque local

```bash
cp .env.example .env.local
npm install
npm test
npm run dev
```

Abre [http://127.0.0.1:4371](http://127.0.0.1:4371). En desarrollo: contraseña `genesis`, token `dev-ingest-token`.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `APP_PASSWORD` | Contraseña de Genesis (obligatoria en producción) |
| `AUTH_SECRET` | Firma de la cookie de sesión |
| `INGEST_TOKEN` | Bearer para atajos y el coach |
| `DATABASE_URL` | Postgres (Supabase). Si falta, se usa `.data/store.json` |
| `DATABASE_SSL` | `require` (por defecto) o `disable` |
| `AI_GATEWAY_API_KEY` | Opcional. En Vercel basta OIDC (`VERCEL_OIDC_TOKEN`). En local, esta clave |
| `AI_MODEL` | Modelo con visión (default `openai/gpt-5.4`; fallback Gemini 3.5 Flash / Claude Sonnet 4.6) |
| `DATA_DIR` | Carpeta del JSON local |

Foto de comida usa **AI SDK + Vercel AI Gateway**. Si el gateway falla, la app muestra un error claro (ya no un plato demo).

## Postgres / Supabase

1. Crea un proyecto en [Supabase](https://supabase.com).
2. Ejecuta `supabase/migrations/001_init.sql` y `002_sports.sql` (SQL editor).
3. Pon `DATABASE_URL` (URI de Postgres, puerto 5432 o pooler 6543).
4. El servidor Next.js usa esa URL; RLS queda activo **sin** políticas públicas (el anon key no alcanza los datos).

## Despliegue en Vercel

1. Crea un proyecto Next.js apuntando a este repo.
2. Añade `APP_PASSWORD`, `AUTH_SECRET`, `INGEST_TOKEN`, `DATABASE_URL`.
3. Deploy. En Vercel, `VERCEL_OIDC_TOKEN` autentica el AI Gateway (sin clave). Opcional: `AI_GATEWAY_API_KEY` + `AI_MODEL`.
4. Abre la URL en el iPhone (Añadir a pantalla de inicio).

Si aún no hay repositorio remoto, crea uno con **Create repo** en Cursor y vuelve a conectar Vercel.

## API para el coach y el atajo

```bash
# Ingesta (Atajos / Watch)
curl -X POST https://TU-DOMINIO/api/ingest \
  -H "Authorization: Bearer $INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"date":"2026-11-30","steps":8000,"active_calories":400}'

# Resumen de 7 días (coach)
curl "https://TU-DOMINIO/api/summary?days=7" \
  -H "Authorization: Bearer $INGEST_TOKEN"
```

Prueba local:

```bash
INGEST_TOKEN=dev-ingest-token bash scripts/sample-ingest.sh http://127.0.0.1:4371
```

JSON de ingesta (los campos se pueden omitir; reenviar el mismo día actualiza):

```json
{
  "date": "2026-11-30",
  "weight_lb": 290,
  "waist_in": 46.5,
  "steps": 8421,
  "active_calories": 387,
  "resting_hr": 64,
  "hrv_ms": 38,
  "sleep_hours": 6.8,
  "bedtime": "22:40",
  "blood_pressure": { "systolic": 134, "diastolic": 86, "pulse": 68 },
  "workouts": [
    {
      "id": "uuid-salud",
      "sport": "gym",
      "type": "Traditional Strength Training",
      "duration_min": 48,
      "avg_hr": 118,
      "rpe": 7
    }
  ]
}
```

## Salud del iPhone → Bitácora (Health Auto Export)

`POST /api/health/import` recibe **todo** lo que manda Health Auto Export (Premium) y lo guarda en `health_samples` (una fila por lectura: métrica, valor, unidad, hora, fuente). Reenviar lo mismo actualiza, no duplica. Con eso se rehace el resumen del día (pasos, kcal activas, FC en reposo, HRV, sueño, peso, presión de la mañana, cintura) y los entrenos. La futura app nativa manda a la misma dirección con `{ "samples": [...], "workouts": [...] }`.

Antes: corre `supabase/migrations/007_health_samples.sql` en el SQL editor.

En Health Auto Export → Automatizaciones → nueva → **REST API**:
1. URL: `https://TU-DOMINIO/api/health/import`
2. Header: `Authorization` = `Bearer TU_INGEST_TOKEN`
3. Formato **JSON**, versión **2**; Métricas: todas; Entrenamientos: sí
4. **Resumir datos**: activado, agrupado por **hora** (así iPhone + Watch no duplican pasos)
5. Rango: **Desde la última sincronización**; frecuencia: cada 1 hora
6. Actualización en segundo plano activada. Solo manda con el iPhone desbloqueado; iOS decide la hora exacta.

Cada envío queda anotado en `health_imports` (cuántas lecturas, días y avisos).

## Atajo de iOS (resumen)

La guía completa está en la app, página **Atajo**.

1. Crea el atajo «Bitácora Salud» y busca muestras de Salud de **hoy** (pasos, energía activa, FC reposo, HRV, sueño + hora de acostarte, peso, presión de la mañana, entrenos).
2. Arma el JSON de arriba.
3. Acción *Get Contents of URL*: POST `/api/ingest` con `Authorization: Bearer …`.
4. Automatización diaria a la hora que termines de entrenar.

`GET /api/summary` incluye `sportFocus`, HRV, bedtime, hambre, presión de la mañana, rachas, medallas, `hoyToca` y cada workout con `sport`, distancia, ritmo, vueltas, indoor, RPE, etc.

Aplica `supabase/migrations/003_vitals_checkin.sql` en el SQL editor si usas Postgres (idempotente; no toca la fila de `settings`).

El mismo `id` de entrenamiento no duplica filas.

## Tests

```bash
npm test
npm run build
```
