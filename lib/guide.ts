import type { Area } from "@/components/area";

/**
 * The in-app user guide (/guia). Update it in the same change that adds or renames something he uses.
 * **Bold** is only for words that are on a screen of the app: lib/guide.test.ts fails when one no longer exists.
 */
export type GuideTopic = {
  id: string;
  area: Area | "general";
  question: string;
  /** Other words he may search with. */
  words: string;
  steps: string[];
  note?: string;
  link?: { href: string; label: string };
};

export const GUIDE_GROUPS: { area: GuideTopic["area"]; title: string }[] = [
  { area: "general", title: "Para empezar" },
  { area: "ejercicio", title: "Ejercicio" },
  { area: "comida", title: "Comida" },
  { area: "salud", title: "Salud y iPhone" },
];

export const GUIDE: GuideTopic[] = [
  {
    id: "cada-dia",
    area: "general",
    question: "¿Qué hago cada día?",
    words: "rutina diaria uso basico empezar",
    steps: [
      "Pésate. Si el iPhone no mandó el peso, toca **Anotar mi peso de hoy**.",
      "Mira qué ejercicio te toca y hazlo.",
      "Anota lo que comas en **Comida**, con una foto o con el código de barras.",
      "Responde **Cómo te sientes**. Son tres toques.",
    ],
    link: { href: "/", label: "Ir a Hoy" },
  },
  {
    id: "de-cero",
    area: "general",
    question: "¿Cómo empiezo de cero?",
    words: "reiniciar borrar nuevo plan fecha inicio dia 1 meta peso semanas",
    steps: [
      "En **Plan**, abre **Con qué cuentas**. Si ya lo llenaste, toca **Editar**.",
      "Cambia la **Fecha de inicio**, el **Peso al empezar (lb)**, el **Peso meta (lb)** y las **Semanas del plan**.",
      "Toca **Guardar perfil**. Hoy vuelve al Día 1, sin racha ni medallas.",
    ],
    note: "Lo de antes no se borra, pero deja de contar. En Salud todavía se ven los últimos 14 días.",
    link: { href: "/plan", label: "Ir a Plan" },
  },
  {
    id: "colores",
    area: "general",
    question: "¿Qué significan los colores?",
    words: "azul verde morado rojo color alerta",
    steps: ["Azul es ejercicio.", "Verde es comida.", "Morado es salud y cómo te sientes.", "Rojo es una alerta, o la marca de tu meta de peso."],
  },
  {
    id: "rutina",
    area: "ejercicio",
    question: "¿Cómo armo mi rutina?",
    words: "ejercicios semana entrenador coach ia guardar no salen",
    steps: [
      "En **Plan**, llena **Con qué cuentas**: dónde entrenas, tu equipo, tus días y lo que tienes que cuidar.",
      "En **Tu semana de ejercicio** ya sale una rutina. Si quieres otra, toca **Armar con IA**, o **Pegar plan del coach** si te la dio tu entrenador.",
      "Toca un día para ver o cambiar sus ejercicios.",
      "Toca **Guardar esta rutina**. Sin este paso, los ejercicios no salen en Hoy.",
    ],
    note: "Con una lesión o presión alta, confirma los ejercicios con tu médico.",
    link: { href: "/plan", label: "Ir a Plan" },
  },
  {
    id: "cambiar-ejercicio",
    area: "ejercicio",
    question: "¿Cómo cambio un ejercicio?",
    words: "otro sugerir sustituir reemplazar maquina ocupada",
    steps: [
      "Solo por hoy: en **Hoy**, toca **Cambiar** al lado del ejercicio y escoge una sugerencia, o escribe el tuyo y toca **Usar**.",
      "Si te arrepientes, toca **Cambiar** otra vez y luego **Volver a** y el nombre del original.",
      "Para siempre: en **Plan**, abre el día, cambia el ejercicio y toca **Guardar esta rutina**.",
    ],
    link: { href: "/", label: "Ir a Hoy" },
  },
  {
    id: "videos",
    area: "ejercicio",
    question: "¿Cómo se hace un ejercicio?",
    words: "video youtube foto tecnica",
    steps: [
      "Los días que entrenas, la foto de cada ejercicio sale en **Hoy**. Cualquier otro día, abre **Plan** y toca un día de la semana.",
      "Toca **Ver video**. Se abre en una ventanita, sin salir de la app.",
      "Al terminar, toca **Cerrar**. Si prefieres verlo allá, toca **Abrir en YouTube**.",
      "Si sale **Buscar en YouTube**, es que no hay un video escogido para ese ejercicio y te lleva a la búsqueda.",
    ],
    link: { href: "/", label: "Ir a Hoy" },
  },
  {
    id: "anotar-ejercicio",
    area: "ejercicio",
    question: "¿Cómo anoto un entrenamiento a mano?",
    words: "caminata gym reloj watch sesion no llego",
    steps: [
      "Una caminata: en **Hoy**, toca **Anotar caminata**, pon la duración y toca **Guardar caminata**.",
      "Otro deporte: en **Salud**, abre **Anotar a mano** y baja hasta **Sesión**.",
    ],
    note: "Si el reloj ya lo mandó, no lo anotes otra vez.",
    link: { href: "/registro", label: "Ir a Anotar a mano" },
  },
  {
    id: "foto-comida",
    area: "comida",
    question: "¿Cómo anoto una comida con foto?",
    words: "plato calorias proteina ia camara",
    steps: [
      "En **Comida**, escoge el **Tipo de comida** y toca **Tomar o subir foto**.",
      "Revisa cuánto te serviste y contesta las preguntas, si salen.",
      "Si algo está mal, escríbelo en **Pista o corrección (opcional)** y toca **Volver a estimar con esta pista**.",
      "Toca **Guardar en el día**. Si no la guardas, no cuenta.",
    ],
    note: "Las calorías de una foto son aproximadas.",
    link: { href: "/comida", label: "Ir a Comida" },
  },
  {
    id: "codigo-barras",
    area: "comida",
    question: "¿Cómo anoto algo que viene en paquete?",
    words: "codigo de barras escanear etiqueta lata botella producto",
    steps: [
      "En **Comida**, toca **Escanear código de barras** y luego **Abrir cámara**.",
      "Si la cámara no lo lee, escribe los números del código.",
      "Si el producto no aparece, toma una foto de su tabla de nutrición.",
      "Di **Cuánto te comiste** y anótalo.",
    ],
    link: { href: "/comida", label: "Ir a Comida" },
  },
  {
    id: "corregir-comida",
    area: "comida",
    question: "¿Cómo corrijo o borro una comida?",
    words: "editar eliminar cantidad mitad error",
    steps: [
      "En **Comida**, baja hasta **Comidas de hoy** y toca **Editar**.",
      "Di cuánto fue de verdad y toca **Guardar cambio**.",
      "Para quitarla, toca **Borrar esta comida** y confirma con **Sí, borrar**.",
    ],
    link: { href: "/comida", label: "Ir a Comida" },
  },
  {
    id: "menu-compras",
    area: "comida",
    question: "¿Cómo uso el menú y las compras?",
    words: "que comer plan criollo lista supermercado presupuesto",
    steps: [
      "En **Comida**, abre **Menú**. Hay tres planes para el día.",
      "Toca **Elegir este día** en el que te guste. En Hoy verás qué te falta de ese menú.",
      "En **Compras** sale la lista para 1 o 2 semanas. Ve marcando lo que compres.",
    ],
    note: "Escoger un menú no anota la comida: cuando comas, súbela con su foto. Los precios son aproximados.",
    link: { href: "/menu", label: "Ir al Menú" },
  },
  {
    id: "metas-comida",
    area: "comida",
    question: "¿Cómo cambio mis calorías y proteína?",
    words: "meta kcal objetivo estatura",
    steps: [
      "En **Plan**, pon tu estatura en **Con qué cuentas** y guarda.",
      "Baja hasta **Metas de comida** y toca **Usar estas metas**.",
      "Para ponerlas tú, ve a **Progreso** y baja hasta **Ajustes del plan**.",
    ],
    link: { href: "/plan", label: "Ir a Plan" },
  },
  {
    id: "peso",
    area: "salud",
    question: "¿Cómo anoto o corrijo mi peso?",
    words: "pesarme bascula libras cambio solo",
    steps: [
      "En **Hoy**, toca **Anotar mi peso de hoy**, escríbelo en libras y toca **Guardar**.",
      "Si ya hay uno, el botón dice **Corregir el peso de hoy**.",
    ],
    note: "El iPhone manda: si llega otra lectura de ese día, reemplaza la que pusiste a mano.",
    link: { href: "/", label: "Ir a Hoy" },
  },
  {
    id: "sincronizar",
    area: "salud",
    question: "¿Cómo paso los datos del iPhone ahora mismo?",
    words: "sincronizar health auto export atajo reloj watch hora no llegan datos pasos",
    steps: [
      "En **Hoy** o en **Salud**, toca **Sincronizar**. Se abre el atajo del iPhone.",
      "Cuando termine, vuelve a FacilFitness. Te dice qué llegó y se actualiza sola.",
      "Si dice **No llegó nada**, desbloquea el iPhone y corre el atajo desde la app Atajos para ver el error.",
    ],
    note: "Sin tocar nada, el iPhone trata de mandarlos cada hora, pero iOS puede atrasarlo. El botón solo sale en iPhone y iPad.",
    link: { href: "/atajo#sincronizar", label: "Preparar el atajo" },
  },
  {
    id: "presion",
    area: "salud",
    question: "¿Cómo anoto la presión, el sueño o la cintura?",
    words: "sistolica diastolica medida pulgadas dormir",
    steps: ["En **Salud**, abre **Anotar a mano**.", "Llena solo lo que tengas y toca **Guardar día**."],
    note: "La app no es un médico. Si marcas 180/120 o más, busca atención.",
    link: { href: "/registro", label: "Ir a Anotar a mano" },
  },
  {
    id: "progreso",
    area: "salud",
    question: "¿Dónde veo cómo voy?",
    words: "graficas racha medallas avance semanas",
    steps: ["En **Plan**, abre **Progreso**: ahí están tu racha, las gráficas y las medallas.", "En **Salud** ves cada dato de los últimos 14 días."],
    link: { href: "/progreso", label: "Ir a Progreso" },
  },
];

const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Every word he typed has to be somewhere in the topic. */
export function searchGuide(query: string): GuideTopic[] {
  const words = plain(query).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^(como|que|para|una|los|las|del|con|mis)$/.test(w));
  if (!words.length) return GUIDE;
  return GUIDE.filter((t) => {
    const text = plain([t.question, t.words, ...t.steps, t.note ?? ""].join(" "));
    return words.every((w) => text.includes(w));
  });
}
