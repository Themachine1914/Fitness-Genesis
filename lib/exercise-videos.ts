/**
 * A short Spanish technique video for the exercises the app suggests, and our own AI-made photo of each
 * (public/ejercicios). Never use YouTube covers or photo libraries as the picture: Genesis wants no copyright doubts.
 * Names come from the base routine, the AI or a coach, so they are matched by words; when in doubt there
 * is no match and the app offers a YouTube search, because the wrong video is worse than none.
 */
type Rule = { id: string; photo: string; channel: string; all: RegExp[]; not?: RegExp };

// First match wins: specific ones go before general ones.
const RULES: Rule[] = [
  { id: "SJuzbIZW6n0", photo: "calentamiento", channel: "gymvirtual", all: [/^calentamiento/] },
  { id: "pF46ZFaR7Ag", photo: "estiramientos", channel: "gymvirtual", all: [/^estiramientos?( (general|generales|suaves?|finales?))?$/] },
  { id: "FgnAl9Yx4c4", photo: "sentadilla-goblet", channel: "Metodo Momentum", all: [/sentadilla/, /goblet|copa/], not: /caja|cajon|silla|banco/ },
  { id: "I63oel2pBKM", photo: "sentadilla-silla", channel: "Entrenador Wellness", all: [/sentadilla/, /silla|caja|cajon|banco/], not: /bulgara|salto|barra/ },
  { id: "BjixzWEw4EY", photo: "sentadilla", channel: "FisioOnline", all: [/^sentadillas?( (libres?|sin peso|con peso corporal|al aire))?$/] },
  { id: "xvCynwyNoP4", photo: "prensa", channel: "Andres Vazquez Personal Trainer", all: [/prensa/, /pierna|inclinada/], not: /pantorrilla|gemelo|talon/ },
  { id: "yxLk9X5C7RU", photo: "peso-muerto-rumano", channel: "DrVíctorLópez", all: [/peso muerto rumano/], not: /una pierna|unilateral|barra/ },
  { id: "GELRUlUSxeI", photo: "press-hombro", channel: "Dra. Isabel Junio", all: [/press/, /hombro|militar/], not: /barra|maquina|landmine|arnold/ },
  { id: "jWnGhz1f5D4", photo: "press-pecho-mancuernas", channel: "Gym Topz", all: [/press/, /pecho|banca/, /mancuerna/], not: /inclinad|declinad|suelo/ },
  { id: "N7DjfGB8-xY", photo: "press-pecho-maquina", channel: "Fitness Consciente", all: [/press (de|en) pecho/], not: /inclinad|declinad|suelo|barra|banda|polea|kettlebell/ },
  { id: "_ifxX0U-xrM", photo: "flexiones-pared", channel: "Hefora ES", all: [/flexion|lagartija|push.?up/, /pared/], not: /biceps/ },
  { id: "oKrqpvZd6hI", photo: "flexiones-inclinadas", channel: "Ejercicios en Casa", all: [/flexion|lagartija|push.?up/, /inclinad|mesa|banco/], not: /biceps|declinad|pies/ },
  { id: "aPe_w7K7tWg", photo: "jalon", channel: "Fitness Consciente", all: [/jalon/, /pecho|polea|dorsal/], not: /cara|brazos? (recto|extendido)|triceps/ },
  { id: "QdlygCkqMkM", photo: "remo-mancuerna", channel: "Prowellness", all: [/remo/, /mancuerna/], not: /menton|inclinado en banco|renegad/ },
  { id: "zqRiAFTcjCc", photo: "remo-banda", channel: "Kranos Calistenia", all: [/remo/, /banda|liga/] },
  { id: "JtTusrYzAos", photo: "remo-polea", channel: "EresFitness", all: [/remo/, /polea|sentado|cable/], not: /menton/ },
  { id: "Xcfs_3DMKlc", photo: "zancada", channel: "Bestcycling", all: [/zancada|desplante|estocada/], not: /lateral|salto|inversa|atras|trasera|bulgara|caminando/ },
  { id: "3SHkXmrQtxQ", photo: "hip-thrust", channel: "Zonapablo", all: [/hip thrust|empuje de cadera/], not: /una pierna/ },
  { id: "oDXM-a-gBt8", photo: "puente", channel: "Móveo Fisioterapia y Pilates", all: [/puente/, /gluteo|cadera/], not: /una pierna|barra/ },
  { id: "zfiOU4yxLKo", photo: "plancha-lateral", channel: "Gabriel Pieren - ES", all: [/plancha lateral/] },
  { id: "d0atctiI7Vw", photo: "plancha", channel: "DeportesUncomo", all: [/^plancha( (abdominal|frontal|baja|en antebrazos|de antebrazos|con antebrazos))?$/] },
  { id: "QABW99qPiNM", photo: "bird-dog", channel: "Muscle & Motion", all: [/bird.?dog|perro.?pajaro|pajaro.?perro/] },
  { id: "0JFVLaTLzHg", photo: "dead-bug", channel: "FisioVanguardia", all: [/dead.?bug|bicho muerto/] },
  { id: "CBCPBnMzsMI", photo: "curl-femoral", channel: "Vitar Club", all: [/curl femoral/], not: /tumbado|acostado|pelota|fitball/ },
  { id: "PY9QylAMtyE", photo: "curl-biceps", channel: "Tecnicas Gymtopz", all: [/curl (de|con) biceps|curl de biceps/], not: /martillo|predicador|concentrad|inclinad|banda|polea/ },
  { id: "uZg6VtRhwQY", photo: "triceps-polea", channel: "Zonapablo", all: [/triceps/, /polea|cuerda|cable/], not: /cabeza/ },
  { id: "nOAUECQEpHs", photo: "elevaciones-laterales", channel: "Dra. Isabel Junio", all: [/elevacion(es)? laterales?/], not: /pierna|cadera|polea|banda/ },
  { id: "CzIBlRFIQk4", photo: "pantorrilla", channel: "Fitness Consciente", all: [/elevacion(es)? de (talon|pantorrilla|gemelo)/], not: /sentado|prensa/ },
  { id: "y6bVbtICZ7I", photo: "subida-cajon", channel: "Armando Martínez - Personal Trainer", all: [/step.?up|subidas? (al?|a un|en) (cajon|banco|escalon)/] },
  { id: "X-xCQ1gh-kA", photo: "face-pull", channel: "HSNstore.com", all: [/face.?pull|jalon a la cara/] },
  { id: "0GKf0FM9HOM", photo: "swing", channel: "HardXFit", all: [/(kettlebell|pesa rusa).*swing|swing.*(kettlebell|pesa rusa)/], not: /una mano/ },
];

/** Walking, cycling and the like: nobody needs a technique video for those. */
const CARDIO = /^(caminar|caminata|caminadora|cinta|trotar|trote|correr|carrera|bici|bicicleta|rodillo|eliptica|nadar|natacion|cardio|descanso|baloncesto|padel)/;

function plain(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Things without a technique video that still get a photo.
const PHOTO_ONLY: [RegExp, string][] = [
  [/^remo con mochila/, "remo-mochila"],
  [/^(caminadora|cinta)/, "caminadora"],
  [/^(caminar|caminata)/, "caminata"],
  [/^(bici|bicicleta|rodillo)/, "bici"],
  [/^eliptica/, "eliptica"],
  [/^(nadar|natacion)/, "nadar"],
];

/** Photos still to be made. Remove a name here when its file is in public/ejercicios. */
export const PHOTOS_PENDING = new Set([
  "curl-femoral", "elevaciones-laterales", "pantorrilla", "subida-cajon", "face-pull", "swing",
  "remo-mochila", "caminadora", "bici", "eliptica", "nadar",
]);

const ruleFor = (n: string) => RULES.find((r) => r.all.every((re) => re.test(n)) && !r.not?.test(n));

/** The app's own photo of an exercise, or null when it has none that is surely the right one. */
export function exercisePhoto(name: string): string | null {
  const n = plain(name);
  const slug = ruleFor(n)?.photo ?? PHOTO_ONLY.find(([re]) => re.test(n))?.[1];
  return slug && !PHOTOS_PENDING.has(slug) ? `/ejercicios/${slug}.jpg` : null;
}

/** `id` is null when there is no chosen video and `url` is a YouTube search. */
export type ExerciseVideo = { id: string | null; url: string; channel: string | null };

export function exerciseVideo(name: string): ExerciseVideo | null {
  const n = plain(name);
  if (!n || CARDIO.test(n)) return null;
  const hit = ruleFor(n);
  if (hit) return { id: hit.id, url: `https://www.youtube.com/watch?v=${hit.id}`, channel: hit.channel };
  return { id: null, url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`cómo hacer ${name.trim()} técnica`)}`, channel: null };
}
