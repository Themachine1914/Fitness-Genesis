import { test } from "node:test";
import assert from "node:assert/strict";
import { bpFlag, isDayLogged, loggingStreak, neverFailTwice, weightProjection } from "./stats";
import { PLAN } from "./plan";

test("blood pressure flags 140/90 and 180/120", () => {
  assert.equal(bpFlag(128, 78), "ok");
  assert.equal(bpFlag(140, 82), "high");
  assert.equal(bpFlag(132, 90), "high");
  assert.equal(bpFlag(180, 90), "crisis");
  assert.equal(bpFlag(150, 120), "crisis");
});

test("streak allows a single miss but not two in a row", () => {
  const today = "2026-12-03";
  const logged = new Set(["2026-12-03", "2026-12-01", "2026-11-30"]);
  assert.equal(loggingStreak(logged, today), 3);
  assert.equal(neverFailTwice(new Set(), today).ok, false);
  assert.equal(neverFailTwice(new Set(["2026-12-02"]), today).ok, true);
});

test("a day with only hunger check-in counts as logged", () => {
  assert.equal(isDayLogged({ date: "2026-11-30", hunger: 3, updatedAt: "t" }), true);
  assert.equal(isDayLogged({ date: "2026-11-30", updatedAt: "t" }), false);
  assert.equal(isDayLogged(undefined, 1, 0), true);
});

test("healthy pace projection from 290 lb", () => {
  assert.equal(weightProjection(PLAN.startDate, 1), 290);
  const week = weightProjection("2026-12-07", 1);
  assert.ok(week < 289.1 && week > 288.9);
});
