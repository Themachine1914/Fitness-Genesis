# Bitácora (fitness-genesis)

@AGENTS.md

## Reglas del proyecto
- Fechas de Postgres: postgres.js devuelve `date` y `timestamptz` como `Date`. En `lib/store-pg.ts` usar siempre `isoDay()` / `isoStamp()` de `lib/dates.ts`, nunca `String(x).slice(0, 10)`.
- Meta de kcal y proteína: una sola, la de ajustes (`settings`, por defecto `FOOD_DEFAULTS`). No volver a poner metas fijas en `PLAN`.
- Las vistas previas de Vercel usan la misma `DATABASE_URL` que producción: lo que se guarde en una vista previa queda en la base real.
- Pruebas: `npm test` (tsx --test lib/*.test.ts). Solo cubren `store-json`; `store-pg` no tiene pruebas contra una base.
