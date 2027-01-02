# FacilFitness (repo fitness-genesis; antes se llamaba Bitácora)

@AGENTS.md

## Reglas del proyecto
- Fechas de Postgres: postgres.js devuelve `date` y `timestamptz` como `Date`. En `lib/store-pg.ts` usar siempre `isoDay()` / `isoStamp()` de `lib/dates.ts`, nunca `String(x).slice(0, 10)`.
- Meta de kcal y proteína: una sola, la de ajustes (`settings`, por defecto `FOOD_DEFAULTS`). No volver a poner metas fijas en `PLAN`.
- Las vistas previas de Vercel usan la misma `DATABASE_URL` que producción: lo que se guarde en una vista previa queda en la base real.
- Pruebas: `npm test` (tsx --test lib/*.test.ts). Solo cubren `store-json`; `store-pg` no tiene pruebas contra una base.
- Datos de Salud: todo entra por `POST /api/health/import` (Bearer `INGEST_TOKEN`). `lib/health-import.ts` convierte Health Auto Export (JSON v2) y el formato propio `{ samples, workouts }` (futura app nativa) a `HealthSample` genérico → tabla `health_samples` (clave métrica + inicio + fuente, sin duplicados). El resumen del día en `daily_logs` se rehace con TODAS las lecturas guardadas de ese día, nunca solo con el lote que llegó. Pasos y kcal: por cada hora se toma el mayor entre iPhone y Watch, así no se duplican.
- Pruebas contra Postgres real: levantar uno local (`/usr/lib/postgresql/16/bin`), correr `supabase/migrations/*.sql` y usar `DATABASE_URL=postgres://...` con `DATABASE_SSL=disable`.
- Botón Sincronizar (`components/sync-phone.tsx`): la web no puede leer Salud, así que abre el atajo "Sincronizar salud" (`lib/sync.ts`), que corre las automatizaciones de Health Auto Export. Después pregunta a `/api/health/sync` hasta ver un envío nuevo en `health_imports`. El peso del iPhone reemplaza al anotado a mano: así lo quiere Genesis.
- Foto de comida: la IA da por ítem `measure` (cucharón, pieza, taza…) y `measure_count`; los botones ½·1·1½·2·3 recalculan en `lib/portions.ts` sin volver a llamar a la IA. 1 cucharón estándar = ¾ taza; "mi cucharón" (`settings.ladle_cups`, migración 008) corrige el tamaño. La IA no debe preguntar porciones.

- Plan (pestaña Plan, `/plan`): perfil y rutina semanal se guardan como JSON en `plan_docs` (migración 009; claves `profile` y `routine`) vía `store.getDoc/putDoc`. Sin la migración, las pantallas abren con valores por defecto y guardar da error claro.
  - `lib/profile.ts`: perfil (lugar, equipo, días lun=1…dom=7, minutos, gustos, qué cuidar, estatura, comidas sí/no). `avoidWords(foodsNo)` hace que el menú, el plan del día y Compras pongan de últimos los platos con esas comidas.
  - `lib/routine.ts`: rutina de 7 días (`sanitizeRoutine` siempre devuelve lun→dom). `baseRoutine` arma una sin IA; `lib/plan-docs.ts` `generateRoutine` usa el AI Gateway (modo `ia` con perfil + métricas de 14 días, modo `coach` ordena el plan pegado sin cambiarlo). POST `/api/routine` devuelve un borrador; solo PUT guarda.
  - "Hoy toca" (`hoyToca(date, routine)`) usa la rutina guardada; sin rutina guardada sigue con lun/mié/vie de `PLAN.gymDays`. Ojo: la merienda extra de días de gym en el menú sigue usando `PLAN.gymDays`.
  - `lib/food-targets.ts`: metas sugeridas = reposo (Mifflin, peso, estatura, edad) + energía activa promedio de Salud (14 días, sin hoy) + 10 % digestión − 625 kcal (1¼ lb/sem), nunca bajo reposo; proteína ¾ g por lb de meta. Solo se aplican cuando él toca "Usar estas metas" (PUT `/api/settings`).

- Código de barras (Comida, `components/barcode-flow.tsx`): lee EAN/UPC con `@zxing/browser` (cámara en vivo, foto del código o números escritos). `/api/foods/barcode` busca primero en `scanned_foods` (migración 010) y después en Open Food Facts (se guarda). Si no aparece, `/api/foods/label` manda la foto de la tabla de nutrición a la IA (`lib/label-ai.ts`). `lib/barcode.ts` valida el dígito de control, convierte OFF (sodio y sal vienen en gramos, kJ ÷ 4.184) y arma el ítem por porciones o gramos. Cada escaneo se anota como su propia comida.
- Editar una comida anotada (`components/meal-row.tsx`, PATCH `/api/meals` con `{ id, date, scales }`): cada ítem guarda `scale` (veces lo anotado) y `basePortion`; `rescaleMeal` recalcula desde la escala guardada, así editar dos veces no multiplica de más. Borrar pide confirmación.
- Fibra y azúcar: opcionales en `FoodItem` (`fiberG`, `sugarG`); la foto y las etiquetas los llenan cuando pueden; `fiberSugar(items)` los suma.

## Diseño "Báscula" (escogido por Genesis el 1 ene 2027)
- Esmalte menta `--enamel #D8E8DF`, dial `--dial #FBFCF9`, tinta `--ink #1E2A24`, aguja roja `--needle #C8281E` (solo alertas y la meta), latón `--brass #B08A3E` (lo que falta). Letra Archivo con eje de ancho; títulos y números en ancho 118–125 (`.font-serif`, `.wide`).
- `app/globals.css` remapea la paleta de Tailwind (stone, amber, rose, emerald, white, black) para que las clases viejas, escritas para fondo oscuro, se lean bien en claro. Para pantallas nuevas usa las variables CSS, no más clases amber/stone.
- 4 pestañas con íconos de línea propios (`components/nav.tsx`): Hoy (`/`), Comida (`/comida`, con Menú y Compras), Salud (`/salud`, con Anotar a mano y Conexión), Plan (`/plan` Mi plan y `/progreso` Progreso).
- Hoy vive en `components/hoy-view.tsx` y Progreso en `components/dashboard-view.tsx`; los dos leen `/api/dashboard`. El peso va en números digitales (`WeightDisplay`), sin aguja: así lo pidió Genesis. Orden de Hoy: báscula digital con botón de peso, qué toca, comida (una sola tarjeta), cuerpo, cómo te sientes. En las barras, rojo = pasarse de un límite (calorías, sodio); la proteína nunca sale en rojo.
- Un color por área (`components/area.tsx`, clases `area-…` en globals.css): azul ejercicio, verde comida, morado salud; Hoy y el peso van en tinta. El rojo nunca es color de área: solo alerta y meta. Dentro de un área usa `var(--area)`, no colores fijos.
- Cambiar un ejercicio por un día: `lib/exercise-swaps.ts` sugiere según lo que trabaja, el equipo y "qué cuidar"; se guarda en `plan_docs` (clave `swaps`, solo la fecha de hoy) y nunca toca la rutina semanal. Una opción nueva debe tener su video en `lib/exercise-videos.ts`.
- Videos de ejercicios: `lib/exercise-videos.ts` enlaza nombres con videos de YouTube en español, que se abren en una ventana dentro de la app. Las fotos son propias, hechas con IA, en `public/ejercicios/`; no usar portadas de YouTube ni bibliotecas de fotos (Genesis no quiere dudas de copyright). Un ejercicio nuevo necesita su foto; las que faltan están en `PHOTOS_PENDING`. Se hicieron con Canva (misma persona, fondo menta; diseño de trabajo DAHfdDGZQfw) y hay que mirar cada una en grande antes de usarla: una postura mala enseña mal.
- Botones = teclas de la báscula: cara sólida y un borde abajo que se hunde al tocar (`.key` en globals.css; `Button` y `LinkButton` en `components/ui/button.tsx`). Tinta = acción principal, cara blanca = segunda, rojo solo para borrar. Nada de enlaces de texto con "→" para acciones: usa `LinkButton`.
- Paneles blancos (`.panel`) sobre el esmalte, huecos claros (`.well`) adentro, opciones como `.chip` con `aria-pressed`. globals.css además convierte las clases viejas (`bg-white/4`, `bg-black/25`, botones `bg-amber-400`) a este mismo estilo.
- Sin etiquetas encima de los títulos, sin "·" para separar datos (usa comas), sin emojis en tarjetas.
- Nada de etiquetas en mayúsculas ni letras de 10–11 px.

## Guía de uso (regla fija de Genesis)
- La guía de la app está en `/guia` y su texto en `lib/guide.ts`. **Todo cambio que agregue, quite o renombre algo que se usa debe actualizar la guía en ese mismo cambio**, sin esperar a que lo pida.
- En la guía, las **negritas** son solo nombres que se ven en pantalla; `lib/guide.test.ts` falla si uno ya no existe.

## Cuentas (fase 1, rama `cuentas`)

- Cada persona tiene su cuenta (`app_users`). Genesis es el dueño: id `genesis`, entra con `APP_PASSWORD` dejando el usuario vacío, y su teléfono usa `INGEST_TOKEN`. Los demás tienen contraseña (scrypt) y un token propio (solo se guarda su sha256, se muestra una vez).
- Toda ruta de datos usa `requireUser()` / `requireIngest()` de `lib/http.ts`, que devuelven `{ userId, store }`. Nunca uses un store global: `getStore(userId)` filtra cada consulta por `user_id`. `scanned_foods` (catálogo de códigos de barras) es compartido a propósito.
- Las metas personales (nombre, edad, sexo, fechas, peso inicial y meta, condiciones) salen de `loadGoals(store, userId)` en `lib/plan-docs.ts`. `PLAN` en `lib/plan.ts` son solo los valores de Genesis; no lo uses directo para algo que dependa de la persona, pasa `goals`.
- Migraciones en dos pasos porque las vistas previas usan la misma base que producción: `011` es compatible con el código viejo; `012` solo después de publicar el código con cuentas. La app no deja crear otra cuenta hasta que corre la 012.
- RLS no protege nada aquí (conexión directa); la separación la hacen el código y `lib/accounts.test.ts`.

## Nombre, ícono y app Android

- La app se llama FacilFitness (2 ene 2027). Los íconos salen de `design/iconos/<nombre>.svg` con `node scripts/make-icons.mjs <nombre>`, que escribe los PNG de `public/` y los mipmap de Android. No edites los PNG a mano.
- `android/`: la app FacilFitness para Android. Es la web adentro (`WebActivity`, un WebView con la sesión del login) más un envío por detrás que lee Health Connect cada hora (WorkManager) y manda `{ samples, workouts }` a `/api/health/import` con el token de la persona. Entra con usuario y contraseña (`/api/login` + `/api/users/token`); la cookie de sesión se copia al WebView, así que no hay segundo login. Al entrar muestra una guía de 4 pasos (Samsung Health → Health Connect, permisos, batería sin restricción, primer envío); la franja "Reloj" de arriba la vuelve a abrir. La cámara de la web (foto de comida con `capture`, escáner con `getUserMedia`) funciona dentro del WebView: no quites `capture="environment"` ni cambies el escáner sin probar en Android.
- El APK lo arma `.github/workflows/android.yml` en cada push que toque `android/`. Sin el secreto `BITACORA_KEYSTORE_B64` se firma con una llave de prueba distinta cada vez, y no actualiza encima de la anterior.
