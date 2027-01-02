import { test } from "node:test";
import assert from "node:assert/strict";
import { exerciseVideo } from "./exercise-videos";
import { sanitizeSwaps, suggestSwaps, withSwaps, type TodayExercise } from "./exercise-swaps";
import { sanitizeProfile } from "./profile";
import { baseRoutine } from "./routine";

const gym = sanitizeProfile({ place: "gym" });
const home = sanitizeProfile({ place: "casa" });

test("suggestions work the same part, and skip what is already in the day", () => {
  assert.deepEqual(suggestSwaps("Sentadilla goblet", ["Sentadilla goblet", "Puente de glúteo"], gym), ["Prensa de pierna", "Sentadilla a silla", "Subidas al cajón"]);
  assert.ok(!suggestSwaps("Press de pecho", ["Press de pecho"], gym).includes("Press de pecho en máquina"));
  assert.deepEqual(suggestSwaps("Calentamiento", [], gym), []);
  assert.deepEqual(suggestSwaps("Algo rarísimo", [], gym), []);
});

test("suggestions respect equipment and what he takes care of", () => {
  assert.deepEqual(suggestSwaps("Remo con mancuerna", [], home), ["Remo con mochila"]);
  const knee = suggestSwaps("Prensa de pierna", [], { ...gym, limits: "Rodilla derecha" });
  assert.deepEqual(knee, ["Sentadilla a silla", "Puente de glúteo"]);
  assert.ok(!suggestSwaps("Puente de glúteo", [], { ...gym, limits: "hernia lumbar" }).includes("Peso muerto rumano"));
});

test("at the gym there is always another one; at home without equipment the gaps are known", () => {
  const gaps = new Set<string>();
  for (const place of ["gym", "casa"])
    for (const limits of ["", "rodilla", "hombro", "espalda baja"]) {
      const profile = sanitizeProfile({ place, limits, days: [1, 2, 3, 5, 6] });
      for (const day of baseRoutine(profile).days)
        for (const ex of day.exercises) {
          if (/Calentamiento|Estiramientos/.test(ex.name)) continue;
          const options = suggestSwaps(ex.name, day.exercises.map((e) => e.name), profile);
          if (!options.length) gaps.add(`${place}: ${ex.name}${/Remo|Caminata/.test(ex.name) ? "" : ` (${limits})`}`);
          for (const o of options) assert.ok(exerciseVideo(o) === null || exerciseVideo(o)!.photo || o === "Remo con mochila", `sin video: ${o}`);
        }
    }
  // No suggestion beats one that hurts: the screen says so and lets him write his own.
  assert.deepEqual([...gaps].sort(), [
    "casa: Caminata a paso rápido",
    "casa: Flexiones en pared o mesa (hombro)",
    "casa: Remo con mochila",
    "casa: Sentadilla a silla (rodilla)",
  ]);
});

test("a swap lasts one day and leaves the routine alone", () => {
  const plan = { kind: "gym" as const, title: "A", hint: "", exercises: [{ name: "Plancha", dose: "3 × 30 s", note: "Respira" }, { name: "Jalón al pecho", dose: "3 × 12", note: "" }] };
  const raw = { date: "2027-01-04", to: { Plancha: "Dead bug", "Jalón al pecho": "Remo sentado en polea" } };
  const [a, b] = withSwaps(plan, sanitizeSwaps(raw, "2027-01-04"), gym).exercises as TodayExercise[];
  assert.equal(a.name, "Dead bug");
  assert.equal(a.dose, "3 × 8 por lado", "reps instead of the plank's seconds");
  assert.equal(a.insteadOf, "Plancha");
  assert.equal(b.dose, "3 × 12");
  assert.equal(withSwaps(plan, sanitizeSwaps(raw, "2027-01-05")).exercises![0].name, "Plancha");
  assert.equal(plan.exercises[0].name, "Plancha");
  assert.deepEqual(sanitizeSwaps("x", "2027-01-04").to, {});
});
