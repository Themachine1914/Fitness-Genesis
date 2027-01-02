import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { exercisePhoto, exerciseVideo, PHOTOS_PENDING } from "./exercise-videos";

const id = (name: string) => exerciseVideo(name)?.url.match(/v=([\w-]{11})$/)?.[1] ?? null;

test("every photo is our own file, and only the pending ones are missing", () => {
  const source = readFileSync(path.join(import.meta.dirname, "exercise-videos.ts"), "utf8");
  assert.doesNotMatch(source, /ytimg|free-exercise-db\//);
  const slugs = [...source.matchAll(/photo: "([\w-]+)"/g), ...source.matchAll(/^ {2}\[\/.*\/, "([\w-]+)"\],$/gm)].map((m) => m[1]);
  assert.equal(slugs.length, 37);
  for (const slug of slugs) {
    const there = existsSync(path.join(import.meta.dirname, "../public/ejercicios", `${slug}.jpg`));
    assert.equal(there, !PHOTOS_PENDING.has(slug), slug);
  }
  assert.equal(exercisePhoto("Sentadilla goblet"), "/ejercicios/sentadilla-goblet.jpg");
  assert.equal(exercisePhoto("Sentadilla búlgara"), null);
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
