import { test } from "node:test";
import assert from "node:assert/strict";
import {
  looseNum,
  parseDistanceKm,
  parseDurationMin,
  parseEnergyKcal,
  parseFlexibleDate,
  parseFlexibleDateTime,
  parseHeartRate,
} from "./parse-qty";

test("looseNum strips units and accepts comma decimals", () => {
  assert.equal(looseNum("118 lpm"), 118);
  assert.equal(looseNum("387 kcal"), 387);
  assert.equal(looseNum("5,2 km"), 5.2);
  assert.equal(looseNum(62), 62);
  assert.equal(looseNum("nope"), undefined);
});

test("duration parses min, h+min, h:mm:ss, and unitless seconds > 600", () => {
  assert.equal(parseDurationMin("48 min"), 48);
  assert.equal(parseDurationMin("1 h 5 min"), 65);
  assert.equal(parseDurationMin("0:48:12"), 48.2);
  assert.equal(parseDurationMin("2892"), 48.2);
  assert.equal(parseDurationMin(2892), 48.2);
  assert.equal(parseDurationMin("48"), 48);
  assert.equal(parseDurationMin("1:05"), 65);
  assert.equal(parseDurationMin("26:10"), 26.17);
  assert.equal(parseDurationMin("1570 s"), 26.17);
});

test("heart rate, energy and distance with Spanish/Health units", () => {
  assert.equal(parseHeartRate("118 lpm"), 118);
  assert.equal(parseHeartRate("118 BPM"), 118);
  assert.equal(parseHeartRate("118 count/min"), 118);
  assert.equal(parseEnergyKcal("387 kcal"), 387);
  assert.equal(parseDistanceKm("5,2 km"), 5.2);
  assert.ok(Math.abs((parseDistanceKm("3 mi") ?? 0) - 4.83) < 0.02);
});

test("Spanish Shortcuts date becomes YYYY-MM-DD", () => {
  assert.equal(parseFlexibleDate("30 nov 2026, 5:32 a. m."), "2026-11-30");
  assert.equal(parseFlexibleDate("30 de noviembre de 2026"), "2026-11-30");
  assert.equal(parseFlexibleDate("2026-11-29"), "2026-11-29");
  assert.equal(parseFlexibleDate("2026-11-29T22:41:00-04:00"), "2026-11-29");
});

test("Spanish Watch start time becomes ISO", () => {
  const iso = parseFlexibleDateTime("30 nov 2026, 7:08 a. m.");
  assert.ok(iso);
  assert.equal(new Date(iso!).toISOString(), "2026-11-30T11:08:00.000Z");
  assert.equal(parseFlexibleDateTime("2026-11-30T07:08:00-04:00"), "2026-11-30T11:08:00.000Z");
});
