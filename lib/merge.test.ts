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
