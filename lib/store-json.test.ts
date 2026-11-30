import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { mergeLogFields, parseIngest } from "./merge";

test("json store upserts ingest payload twice without duplicating workouts", async () => {
  process.env.DATA_DIR = await mkdtemp(path.join(os.tmpdir(), "bitacora-"));
  const { jsonStore } = await import("./store-json");
  const payload = parseIngest({
    date: "2026-11-30",
    steps: 100,
    workouts: [{ id: "same-wo", type: "Strength", duration_min: 30 }],
  });
  const firstLog = mergeLogFields(undefined, payload.log, "apple_health");
  await jsonStore.upsertLog(firstLog);
  await jsonStore.upsertWorkout(payload.workouts[0]);
  const second = parseIngest({
    date: "2026-11-30",
    steps: 2500,
    workouts: [{ id: "same-wo", type: "Strength", duration_min: 44 }],
  });
  await jsonStore.upsertLog(mergeLogFields(await jsonStore.getLog("2026-11-30"), second.log, "apple_health"));
  await jsonStore.upsertWorkout(second.workouts[0]);
  const log = await jsonStore.getLog("2026-11-30");
  const workouts = await jsonStore.listWorkouts("2026-11-30", "2026-11-30");
  assert.equal(log?.steps, 2500);
  assert.equal(workouts.length, 1);
  assert.equal(workouts[0].durationMin, 44);
});

test("json store dedupes watch workouts by start time", async () => {
  process.env.DATA_DIR = await mkdtemp(path.join(os.tmpdir(), "bitacora-"));
  const { jsonStore } = await import("./store-json");
  const { parseIngest } = await import("./merge");
  const first = parseIngest({
    workout_type: "Caminata",
    workout_start: "2026-11-30T07:08:00-04:00",
    workout_duration: "26:10",
    workout_distance: "2,19 km",
  });
  const second = parseIngest({
    workout_type: "Caminata",
    workout_start: "2026-11-30T07:08:00-04:00",
    workout_duration: "26:10",
    workout_distance: "2.19 km",
    workout_kcal: 190,
  });
  await jsonStore.upsertWorkout(first.workouts[0]);
  await jsonStore.upsertWorkout(second.workouts[0]);
  const rows = await jsonStore.listWorkouts("2026-11-30", "2026-11-30");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].activeKcal, 190);
  assert.equal(rows[0].sport, "walking");
});
