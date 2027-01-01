# Bitácora (fitness-genesis)

@AGENTS.md

## Reglas del proyecto
- Fechas de Postgres: postgres.js devuelve `date` y `timestamptz` como `Date`. En `lib/store-pg.ts` usar siempre `isoDay()` / `isoStamp()` de `lib/dates.ts`, nunca `String(x).slice(0, 10)`.
- Meta de kcal y proteína: una sola, la de ajustes (`settings`, por defecto `FOOD_DEFAULTS`). No volver a poner metas fijas en `PLAN`.
- Las vistas previas de Vercel usan la misma `DATABASE_URL` que producción: lo que se guarde en una vista previa queda en la base real.
- Pruebas: `npm test` (tsx --test lib/*.test.ts). Solo cubren `store-json`; `store-pg` no tiene pruebas contra una base.
- Datos de Salud: todo entra por `POST /api/health/import` (Bearer `INGEST_TOKEN`). `lib/health-import.ts` convierte Health Auto Export (JSON v2) y el formato propio `{ samples, workouts }` (futura app nativa) a `HealthSample` genérico → tabla `health_samples` (clave métrica + inicio + fuente, sin duplicados). El resumen del día en `daily_logs` se rehace con TODAS las lecturas guardadas de ese día, nunca solo con el lote que llegó. Pasos y kcal: por cada hora se toma el mayor entre iPhone y Watch, así no se duplican.
- Pruebas contra Postgres real: levantar uno local (`/usr/lib/postgresql/16/bin`), correr `supabase/migrations/*.sql` y usar `DATABASE_URL=postgres://...` con `DATABASE_SSL=disable`.
- Foto de comida: la IA da por ítem `measure` (cucharón, pieza, taza…) y `measure_count`; los botones ½·1·1½·2·3 recalculan en `lib/portions.ts` sin volver a llamar a la IA. 1 cucharón estándar = ¾ taza; "mi cucharón" (`settings.ladle_cups`, migración 008) corrige el tamaño. La IA no debe preguntar porciones.
