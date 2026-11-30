import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays } from "./dates";
import { computeBadges, complianceStreak, hoyToca, weightProgress } from "./gamification";
import type { DailyLog, Workout } from "./types";

function log(partial: Partial<DailyLog> & { date: string }): DailyLog {
  return { updatedAt: "t", ...partial };
}

function gym(date: string): Workout {
  return { id: `w-${date}`, date, sport: "gym", type: "gym", source: "manual" };
}

test("hoy toca gym Mon/Wed/Fri, walk midweek, rest Sunday", () => {
  assert.equal(hoyToca("2026-11-30").kind, "gym"); // Monday
  assert.equal(hoyToca("2026-12-02").kind, "gym"); // Wednesday
  assert.equal(hoyToca("2026-12-04").kind, "gym"); // Friday
  assert.equal(hoyToca("2026-12-01").kind, "walk"); // Tuesday
  assert.equal(hoyToca("2026-12-06").kind, "rest"); // Sunday
});

test("compliance streak needs a workout on gym days", () => {
  const logs = [
    log({ date: "2026-11-30", weightLb: 290, mood: 3 }),
    log({ date: "2026-12-01", steps: 4000 }),
  ];
  assert.equal(complianceStreak(logs, [], [], "2026-12-01"), 1);
  assert.equal(complianceStreak(logs, [], [gym("2026-11-30")], "2026-12-01"), 2);
});

test("weight progress from 290 toward 250", () => {
  const p = weightProgress([log({ date: "2026-12-01", weightLb: 280 })]);
  assert.equal(p.lostLb, 10);
  assert.equal(p.remainingLb, 30);
  assert.equal(p.pct, 25);
});

test("badges for 5 lb lost, 7-day streak and a 3/3 week", () => {
  const logs = Array.from({ length: 7 }, (_, i) =>
    log({
      date: addDays("2026-11-30", i),
      weightLb: i === 6 ? 285 : 290,
      mood: 3,
      stress: 2,
      hunger: 3,
    }),
  );
  const workouts = [gym("2026-11-30"), gym("2026-12-02"), gym("2026-12-04")];
  const badges = computeBadges({
    logs,
    meals: [],
    workouts,
    today: "2026-12-06",
    loggingStreak: 7,
    complianceStreak: 7,
    weeklyTarget: 3,
  });
  assert.equal(badges.find((b) => b.id === "menos_5")?.earned, true);
  assert.equal(badges.find((b) => b.id === "menos_10")?.earned, false);
  assert.equal(badges.find((b) => b.id === "racha_7")?.earned, true);
  assert.equal(badges.find((b) => b.id === "semana_1")?.earned, true);
});
