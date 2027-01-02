/**
 * A short Spanish technique video for the exercises the app suggests. The video's own cover is the photo.
 * Names come from the base routine, the AI or a coach, so they are matched by words; when in doubt there
 * is no match and the app offers a YouTube search, because the wrong video is worse than none.
 */
type Rule = { id: string; channel: string; all: RegExp[]; not?: RegExp };

// First match wins: specific ones go before general ones.
const RULES: Rule[] = [
  { id: "SJuzbIZW6n0", channel: "gymvirtual", all: [/^calentamiento/] },
  { id: "pF46ZFaR7Ag", channel: "gymvirtual", all: [/^estiramientos?( (general|generales|suaves?|finales?))?$/] },
  { id: "FgnAl9Yx4c4", channel: "Metodo Momentum", all: [/sentadilla/, /goblet|copa/], not: /caja|cajon|silla|banco/ },
  { id: "I63oel2pBKM", channel: "Entrenador Wellness", all: [/sentadilla/, /silla|caja|cajon|banco/], not: /bulgara|salto|barra/ },
  { id: "BjixzWEw4EY", channel: "FisioOnline", all: [/^sentadillas?( (libres?|sin peso|con peso corporal|al aire))?$/] },
  { id: "xvCynwyNoP4", channel: "Andres Vazquez Personal Trainer", all: [/prensa/, /pierna|inclinada/], not: /pantorrilla|gemelo|talon/ },
  { id: "yxLk9X5C7RU", channel: "DrVíctorLópez", all: [/peso muerto rumano/], not: /una pierna|unilateral|barra/ },
  { id: "GELRUlUSxeI", channel: "Dra. Isabel Junio", all: [/press/, /hombro|militar/], not: /barra|maquina|landmine|arnold/ },
  { id: "jWnGhz1f5D4", channel: "Gym Topz", all: [/press/, /pecho|banca/, /mancuerna/], not: /inclinad|declinad|suelo/ },
  { id: "N7DjfGB8-xY", channel: "Fitness Consciente", all: [/press (de|en) pecho/], not: /inclinad|declinad|suelo|barra|banda|polea|kettlebell/ },
  { id: "_ifxX0U-xrM", channel: "Hefora ES", all: [/flexion|lagartija|push.?up/, /pared/], not: /biceps/ },
  { id: "oKrqpvZd6hI", channel: "Ejercicios en Casa", all: [/flexion|lagartija|push.?up/, /inclinad|mesa|banco/], not: /biceps|declinad|pies/ },
  { id: "aPe_w7K7tWg", channel: "Fitness Consciente", all: [/jalon/, /pecho|polea|dorsal/], not: /cara|brazos? (recto|extendido)|triceps/ },
  { id: "QdlygCkqMkM", channel: "Prowellness", all: [/remo/, /mancuerna/], not: /menton|inclinado en banco|renegad/ },
  { id: "zqRiAFTcjCc", channel: "Kranos Calistenia", all: [/remo/, /banda|liga/] },
  { id: "JtTusrYzAos", channel: "EresFitness", all: [/remo/, /polea|sentado|cable/], not: /menton/ },
  { id: "Xcfs_3DMKlc", channel: "Bestcycling", all: [/zancada|desplante|estocada/], not: /lateral|salto|inversa|atras|trasera|bulgara|caminando/ },
  { id: "3SHkXmrQtxQ", channel: "Zonapablo", all: [/hip thrust|empuje de cadera/], not: /una pierna/ },
  { id: "oDXM-a-gBt8", channel: "Móveo Fisioterapia y Pilates", all: [/puente/, /gluteo|cadera/], not: /una pierna|barra/ },
  { id: "zfiOU4yxLKo", channel: "Gabriel Pieren - ES", all: [/plancha lateral/] },
  { id: "d0atctiI7Vw", channel: "DeportesUncomo", all: [/^plancha( (abdominal|frontal|baja|en antebrazos|de antebrazos|con antebrazos))?$/] },
  { id: "QABW99qPiNM", channel: "Muscle & Motion", all: [/bird.?dog|perro.?pajaro|pajaro.?perro/] },
  { id: "0JFVLaTLzHg", channel: "FisioVanguardia", all: [/dead.?bug|bicho muerto/] },
  { id: "CBCPBnMzsMI", channel: "Vitar Club", all: [/curl femoral/], not: /tumbado|acostado|pelota|fitball/ },
  { id: "PY9QylAMtyE", channel: "Tecnicas Gymtopz", all: [/curl (de|con) biceps|curl de biceps/], not: /martillo|predicador|concentrad|inclinad|banda|polea/ },
  { id: "uZg6VtRhwQY", channel: "Zonapablo", all: [/triceps/, /polea|cuerda|cable/], not: /cabeza/ },
  { id: "nOAUECQEpHs", channel: "Dra. Isabel Junio", all: [/elevacion(es)? laterales?/], not: /pierna|cadera|polea|banda/ },
  { id: "CzIBlRFIQk4", channel: "Fitness Consciente", all: [/elevacion(es)? de (talon|pantorrilla|gemelo)/], not: /sentado|prensa/ },
  { id: "y6bVbtICZ7I", channel: "Armando Martínez - Personal Trainer", all: [/step.?up|subidas? (al?|a un|en) (cajon|banco|escalon)/] },
  { id: "X-xCQ1gh-kA", channel: "HSNstore.com", all: [/face.?pull|jalon a la cara/] },
  { id: "0GKf0FM9HOM", channel: "HardXFit", all: [/(kettlebell|pesa rusa).*swing|swing.*(kettlebell|pesa rusa)/], not: /una mano/ },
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

export type ExerciseVideo = { url: string; photo: string | null; channel: string | null };

export function exerciseVideo(name: string): ExerciseVideo | null {
  const n = plain(name);
  if (!n || CARDIO.test(n)) return null;
  const hit = RULES.find((r) => r.all.every((re) => re.test(n)) && !r.not?.test(n));
  if (hit) {
    return { url: `https://www.youtube.com/watch?v=${hit.id}`, photo: `https://i.ytimg.com/vi/${hit.id}/mqdefault.jpg`, channel: hit.channel };
  }
  return { url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`cómo hacer ${name.trim()} técnica`)}`, photo: null, channel: null };
}
