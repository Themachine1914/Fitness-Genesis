import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dailyFromSamples,
  dedupeSamples,
  parseHaeDate,
  parseHealthAutoExport,
  parseHealthImport,
  touchedDays,
} from "./health-import";

// Shape taken from Health Auto Export's JSON v2 docs (help.healthyapps.dev, export format).
const hae = {
  data: {
    metrics: [
      {
        name: "step_count",
        units: "count",
        data: [
          { date: "2026-12-02 07:00:00 -0400", qty: 1200, source: "Apple Watch" },
          { date: "2026-12-02 07:00:00 -0400", qty: 1100, source: "iPhone" },
          { date: "2026-12-02 08:00:00 -0400", qty: 800, source: "Apple Watch|iPhone" },
        ],
      },
      {
        name: "active_energy",
        units: "kJ",
        data: [{ date: "2026-12-02 07:00:00 -0400", qty: 418.4, source: "Apple Watch" }],
      },
      {
        name: "resting_heart_rate",
        units: "count/min",
        data: [{ date: "2026-12-02 00:00:00 -0400", qty: 64, source: "Apple Watch" }],
      },
      {
        name: "heart_rate_variability",
        units: "ms",
        data: [{ date: "2026-12-02 00:00:00 -0400", qty: 38.4, source: "Apple Watch" }],
      },
      {
        name: "weight_body_mass",
        units: "kg",
        data: [{ date: "2026-12-02 06:10:00 -0400", qty: 130, source: "Báscula" }],
      },
      {
        name: "blood_pressure",
        units: "mmHg",
        data: [
          { date: "2026-12-02 06:15:00 -0400", systolic: 134, diastolic: 86, source: "Omron" },
          { date: "2026-12-02 20:00:00 -0400", systolic: 128, diastolic: 80, source: "Omron" },
        ],
      },
      {
        name: "heart_rate",
        units: "count/min",
        data: [{ date: "2026-12-02 07:00:00 -0400", Min: 60, Avg: 95, Max: 140, source: "Apple Watch" }],
      },
      {
        name: "sleep_analysis",
        units: "hr",
        data: [
          {
            date: "2026-12-02 00:00:00 -0400",
            totalSleep: 6.8,
            core: 3.9,
            deep: 1.1,
            rem: 1.8,
            awake: 0.4,
            sleepStart: "2026-12-01 22:40:00 -0400",
            sleepEnd: "2026-12-02 05:35:00 -0400",
            source: "Apple Watch",
          },
        ],
      },
      { name: "vo2_max", units: "ml/(kg·min)", data: [{ date: "2026-12-02 09:00:00 -0400", qty: 31.2, source: "Apple Watch" }] },
    ],
    workouts: [
      {
        id: "8F2B-AAA",
        name: "Traditional Strength Training",
        start: "2026-12-02 05:45:00 -0400",
        end: "2026-12-02 06:33:00 -0400",
        duration: 2880,
        activeEnergyBurned: { qty: 310, units: "kcal" },
        heartRate: { min: { qty: 80, units: "bpm" }, avg: { qty: 118, units: "bpm" }, max: { qty: 152, units: "bpm" } },
        isIndoor: true,
      },
      {
        id: "8F2B-BBB",
        name: "Outdoor Walk",
        start: "2026-12-02 18:00:00 -0400",
        duration: 1800,
        distance: { qty: 1.5, units: "mi" },
        location: "Outdoor",
      },
    ],
  },
};

test("parseHaeDate reads Health Auto Export dates with offset", () => {
  assert.equal(parseHaeDate("2026-12-02 07:00:00 -0400"), "2026-12-02T11:00:00.000Z");
  assert.equal(parseHaeDate("2024-02-06 14:30:00 -0800"), "2024-02-06T22:30:00.000Z");
  assert.equal(parseHaeDate(""), undefined);
});

test("every Health Auto Export reading becomes a generic sample", () => {
  const parsed = parseHealthAutoExport(hae);
  assert.equal(parsed.origin, "health_auto_export");
  assert.equal(parsed.samples.length, 12);
  const bp = parsed.samples.find((s) => s.metric === "blood_pressure");
  assert.deepEqual(bp?.extra, { systolic: 134, diastolic: 86 });
  const hr = parsed.samples.find((s) => s.metric === "heart_rate");
  assert.equal(hr?.value, 95);
  assert.deepEqual(hr?.extra, { Min: 60, Avg: 95, Max: 140 });
  const vo2 = parsed.samples.find((s) => s.metric === "vo2_max");
  assert.equal(vo2?.value, 31.2);
  assert.equal(vo2?.day, "2026-12-02");
});

test("workouts map to the existing workout shape without duplicating ids", () => {
  const { workouts } = parseHealthAutoExport(hae);
  assert.equal(workouts.length, 2);
  const gym = workouts[0];
  assert.equal(gym.externalId, "8F2B-AAA");
  assert.equal(gym.sport, "gym");
  assert.equal(gym.durationMin, 48);
  assert.equal(gym.avgHr, 118);
  assert.equal(gym.maxHr, 152);
  assert.equal(gym.activeKcal, 310);
  assert.equal(gym.indoor, true);
  assert.equal(gym.date, "2026-12-02");
  const walk = workouts[1];
  assert.equal(walk.distanceKm, 2.41);
  assert.equal(walk.indoor, false);
});

test("daily summary: steps are not doubled when iPhone and Watch both report", () => {
  const { samples } = parseHealthAutoExport(hae);
  const log = dailyFromSamples("2026-12-02", samples);
  assert.equal(log.steps, 2000); // max(1200, 1100) + 800
  assert.equal(log.activeCalories, 100); // 418.4 kJ
  assert.equal(log.restingHr, 64);
  assert.equal(log.hrvMs, 38);
  assert.equal(log.weightLb, 286.6); // 130 kg
  assert.equal(log.bpSystolic, 134); // morning reading
  assert.equal(log.bpDiastolic, 86);
  assert.equal(log.sleepHours, 6.8);
  assert.equal(log.bedtime, "22:40");
});

test("sleep counts for the day he woke up", () => {
  const { samples } = parseHealthAutoExport(hae);
  const sleep = samples.find((s) => s.metric === "sleep_analysis");
  assert.equal(sleep?.day, "2026-12-02");
});

test("resending the same batch does not create new rows", () => {
  const { samples } = parseHealthAutoExport(hae);
  assert.equal(dedupeSamples([...samples, ...samples]).length, samples.length);
});

test("native app format lands in the same samples", () => {
  const parsed = parseHealthImport({
    samples: [
      { metric: "step_count", value: 500, unit: "count", start: "2026-12-03T12:00:00Z", source: "Bitácora iOS" },
      { metric: "blood_pressure", value: 130, unit: "mmHg", start: "2026-12-03T10:00:00Z", extra: { systolic: 130, diastolic: 84 } },
      { metric: "", value: 1, start: "2026-12-03T10:00:00Z" },
    ],
    workouts: [{ id: "w1", type: "Walking", start: "2026-12-03T22:00:00Z", duration_min: 30 }],
  });
  assert.equal(parsed.origin, "app");
  assert.equal(parsed.samples.length, 2);
  assert.equal(parsed.warnings.length, 1);
  assert.equal(parsed.workouts.length, 1);
  assert.deepEqual(touchedDays(parsed), ["2026-12-03"]);
  const log = dailyFromSamples("2026-12-03", parsed.samples);
  assert.equal(log.steps, 500);
  assert.equal(log.bpDiastolic, 84);
});

test("health view: Spanish names, kg to lb, steps add up without doubling", async () => {
  const { metricViews } = await import("./health-view");
  const { samples } = parseHealthAutoExport(hae);
  const views = metricViews(samples, ["2026-12-01", "2026-12-02"]);
  const steps = views.find((v) => v.metric === "step_count");
  assert.equal(steps?.label, "Pasos");
  assert.equal(steps?.latest.value, 2000);
  const weight = views.find((v) => v.metric === "weight_body_mass");
  assert.equal(weight?.unit, "lb");
  assert.equal(Math.round((weight?.latest.value ?? 0) * 10) / 10, 286.6);
  const bp = views.find((v) => v.metric === "blood_pressure");
  assert.equal(bp?.latest.text, "128/80"); // the latest reading of the day
});
