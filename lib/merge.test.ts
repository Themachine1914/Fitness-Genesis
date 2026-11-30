import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeLogFields, parseIngest, workoutKey } from "./merge";

test("ingest parses apple health payload and defaults date", () => {
  const { date, log, workouts } = parseIngest({
    date: "2026-11-30",
    steps: 1000,
    active_energy_kcal: 200,
    blood_pressure: { systolic: 132, diastolic: 84, pulse: 70 },
    workouts: [{ type: "Strength", duration_min: 40, avg_hr: 120, id: "abc" }],
  });
  assert.equal(date, "2026-11-30");
  assert.equal(log.steps, 1000);
  assert.equal(log.activeCalories, 200);
  assert.equal(log.bpSystolic, 132);
  assert.equal(workouts.length, 1);
  assert.equal(workouts[0].externalId, "abc");
  assert.equal(workouts[0].sport, "gym");
});

test("ingest accepts HRV, bedtime ISO and hunger", () => {
  const { log } = parseIngest({
    date: "2026-11-30",
    resting_heart_rate: 62,
    hrv_ms: 44.5,
    sleep_start: "2026-11-29T22:41:00-04:00",
    hunger: 4,
    drinks: 1,
  });
  assert.equal(log.restingHr, 62);
  assert.equal(log.hrvMs, 44.5);
  assert.equal(log.bedtime, "22:41");
  assert.equal(log.hunger, 4);
  assert.equal(log.alcoholDrinks, 1);
});

test("ingest maps Apple Health cycling trainer and running distance", () => {
  const { workouts } = parseIngest({
    date: "2026-11-30",
    workouts: [
      { type: "Indoor Cycle", duration_min: 40, distance_km: 20, avg_hr: 130 },
      { sport: "running", type: "Running", duration_min: 30, distance_km: 5 },
    ],
  });
  assert.equal(workouts[0].sport, "cycling");
  assert.equal(workouts[0].indoor, true);
  assert.equal(workouts[1].sport, "running");
  assert.ok((workouts[1].paceMinPerKm ?? 0) > 5.9 && (workouts[1].paceMinPerKm ?? 0) < 6.1);
});

test("upsert merges only provided fields", () => {
  const first = mergeLogFields(undefined, { date: "2026-11-30", steps: 500, notes: "a" }, "manual");
  const second = mergeLogFields(first, { date: "2026-11-30", weightLb: 289 }, "apple_health");
  assert.equal(second.steps, 500);
  assert.equal(second.weightLb, 289);
  assert.equal(second.notes, "a");
  assert.equal(second.source, "merged");
});

test("workout identity uses external id", () => {
  assert.equal(
    workoutKey({
      id: "1",
      date: "2026-11-30",
      sport: "gym",
      type: "x",
      source: "apple_health",
      externalId: "hk-1",
    }),
    "hk-1",
  );
});

test("Spanish iOS Shortcuts text: duration, hr, energy, comma km, date", () => {
  const { date, log, workouts, warnings } = parseIngest({
    date: "30 nov 2026, 5:32 a. m.",
    active_energy: "387 kcal",
    workouts: {
      id: "hk-es-1",
      type: "Entrenamiento de fuerza tradicional",
      duration: "1 h 5 min",
      avg_hr: "118 lpm",
      distance: "5,2 km",
    },
  });
  assert.equal(date, "2026-11-30");
  assert.equal(log.activeCalories, 387);
  assert.equal(workouts.length, 1);
  assert.equal(workouts[0].sport, "gym");
  assert.equal(workouts[0].durationMin, 65);
  assert.equal(workouts[0].avgHr, 118);
  assert.equal(workouts[0].distanceKm, 5.2);
  assert.equal(warnings.length, 0);
});

test("duration formats and unitless seconds; top-level workout object", () => {
  const a = parseIngest({
    date: "2026-11-29",
    type: "Ciclismo en interiores",
    duration: "0:48:12",
    heart_rate: "118 BPM",
    energy: "387 kcal",
  });
  assert.equal(a.workouts.length, 1);
  assert.equal(a.workouts[0].sport, "cycling");
  assert.equal(a.workouts[0].indoor, true);
  assert.equal(a.workouts[0].durationMin, 48.2);
  assert.equal(a.workouts[0].avgHr, 118);
  assert.equal(a.log.activeCalories, 387);

  const b = parseIngest({
    date: "2026-11-29",
    workout: { type: "Correr", duration: "2892", average_heart_rate: "118 count/min" },
  });
  assert.equal(b.workouts[0].sport, "running");
  assert.equal(b.workouts[0].durationMin, 48.2);
  assert.equal(b.workouts[0].avgHr, 118);
});

test("Spanish workout types map to sports", () => {
  const names: [string, string][] = [
    ["Entrenamiento de fuerza tradicional", "gym"],
    ["Ciclismo en interiores", "cycling"],
    ["Correr", "running"],
    ["Baloncesto", "basketball"],
    ["Caminar", "walking"],
    ["Natación", "swimming"],
    ["HIIT", "gym"],
  ];
  for (const [type, sport] of names) {
    const { workouts } = parseIngest({ date: "2026-11-29", workouts: [{ type, duration: "48 min" }] });
    assert.equal(workouts[0].sport, sport, type);
  }
});

test("one bad workout does not drop the rest; warnings returned", () => {
  const { workouts, warnings, log } = parseIngest({
    date: "2026-11-29",
    steps: "nope",
    workouts: [{ type: "Caminar", duration: "48 min" }, { duration: "10 min" }, { type: "Correr", avg_hr: "118 lpm" }],
  });
  assert.equal(workouts.length, 2);
  assert.equal(workouts[0].sport, "walking");
  assert.equal(workouts[1].sport, "running");
  assert.equal(log.steps, undefined);
  assert.ok(warnings.some((w) => /pasos/i.test(w)));
  assert.ok(warnings.some((w) => /falta el tipo/i.test(w)));
});
