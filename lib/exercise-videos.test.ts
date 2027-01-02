import { test } from "node:test";
import assert from "node:assert/strict";
import { exerciseVideo } from "./exercise-videos";
import { sanitizeProfile } from "./profile";
import { baseRoutine } from "./routine";

const id = (name: string) => exerciseVideo(name)?.url.match(/v=([\w-]{11})$/)?.[1] ?? null;

test("every strength exercise the app suggests by itself has a photo, except the backpack row", () => {
  const missing = new Set<string>();
  const sets = [["maquinas"], ["mancuernas"], ["mancuernas", "banco"], ["bandas"], ["bici"], ["eliptica"], []];
  for (const equipment of sets)
    for (const place of ["gym", "casa"])
      for (const limits of ["", "rodilla"])
        for (const day of baseRoutine(sanitizeProfile({ place, equipment, limits, days: [1, 2, 3, 5, 6], minutesPerSession: 60 })).days)
          for (const ex of day.exercises) {
            const v = exerciseVideo(ex.name);
            if (v && !v.photo) missing.add(ex.name);
          }
  assert.deepEqual([...missing], ["Remo con mochila"]);
});

test("look-alike names do not get the wrong video", () => {
  assert.notEqual(id("Plancha"), id("Plancha lateral"));
  assert.notEqual(id("Jalón al pecho"), id("Jalón a la cara"));
  assert.notEqual(id("Press de pecho con mancuernas"), id("Press de pecho en máquina"));
  for (const other of ["Sentadilla búlgara", "Sentadilla con barra", "Flexiones de bíceps en banco", "Plancha con toque de hombros", "Pechuga a la plancha", "Curl martillo", "Press inclinado con mancuernas", "Zancada lateral"]) {
    assert.equal(id(other), null, other);
    assert.match(exerciseVideo(other)!.url, /results\?search_query=/);
  }
});

test("cardio has no video and odd names are safe in the link", () => {
  assert.equal(exerciseVideo("Caminata a paso rápido"), null);
  assert.equal(exerciseVideo("  "), null);
  assert.ok(exerciseVideo('Remo & "giro" #2')!.url.endsWith(encodeURIComponent('cómo hacer Remo & "giro" #2 técnica')));
});
