import assert from "node:assert/strict";
import { test } from "node:test";
import { avoidsItem } from "./day-plans";
import { restingKcal, suggestFoodTargets, weightTrend } from "./food-targets";
import { hoyToca } from "./gamification";
import { menuItems } from "./menu";
import { avoidWords, mentionsAvoided, sanitizeProfile } from "./profile";
import { baseRoutine, routineDayFor, sanitizeRoutine } from "./routine";
import type { DailyLog } from "./types";

const log = (date: string, extra: Partial<DailyLog>): DailyLog => ({ date, updatedAt: "", ...extra });

test("sanitizeProfile keeps valid fields and drops junk", () => {
  const p = sanitizeProfile({
    place: "casa",
    equipment: ["mancuernas", "cohete", "mancuernas"],
    days: [5, 1, 9, 1],
    minutesPerSession: 45,
    likes: ["caminar", "volar"],
    heightCm: 180,
    foodsNo: "cerdo",
  });
  assert.equal(p.place, "casa");
  assert.deepEqual(p.equipment, []); // one bad value fails the array, so it falls back
  assert.deepEqual(p.days, []);
  assert.equal(p.minutesPerSession, 45);
  assert.deepEqual(p.likes, ["caminar"]);
  assert.equal(p.heightCm, 180);
  const ok = sanitizeProfile({ equipment: ["mancuernas", "banco", "mancuernas"], days: [5, 1, 1] });
  assert.deepEqual(ok.equipment, ["mancuernas", "banco"]);
  assert.deepEqual(ok.days, [1, 5]);
  assert.equal(sanitizeProfile(null).place, "gym");
});

test("avoid words match dishes with accents and plurals", () => {
  assert.deepEqual(avoidWords("cerdo, mariscos y leche\nno hígado"), ["cerdo", "mariscos", "leche", "hígado"]);
  assert.ok(mentionsAvoided("Pechuga con huevos", ["huevo"]));
  assert.ok(mentionsAvoided("Higado encebollado", ["hígado"]));
  assert.ok(!mentionsAvoided("Pollo guisado", ["cerdo"]));
  const withEgg = menuItems().filter((i) => avoidsItem(i, ["huevo"]));
  assert.ok(withEgg.length > 0);
});

test("baseRoutine uses only his days and fits strength + cardio", () => {
  const r = baseRoutine(sanitizeProfile({ days: [1, 2, 4, 6], equipment: ["mancuernas"], minutesPerSession: 50 }));
  assert.equal(r.days.length, 7);
  const active = r.days.filter((d) => d.kind !== "descanso").map((d) => d.weekday);
  assert.deepEqual(active, [1, 2, 4, 6]);
  assert.ok(r.days.filter((d) => d.kind === "fuerza").length >= 2);
  assert.ok(r.days.every((d) => d.kind !== "descanso" || d.exercises.length === 0));
});

test("baseRoutine keeps lunges out when a knee needs care", () => {
  const r = baseRoutine(sanitizeProfile({ days: [1, 3, 5], equipment: ["mancuernas"], limits: "rodilla derecha" }));
  const names = r.days.flatMap((d) => d.exercises.map((e) => e.name)).join(" ");
  assert.ok(!/Zancadas|goblet/.test(names));
});

test("sanitizeRoutine fills missing days and clears rest days", () => {
  const r = sanitizeRoutine({
    source: "ia",
    days: [
      { weekday: 3, kind: "fuerza", title: "", minutes: 50, exercises: [{ name: "Sentadilla", dose: "3 × 10" }] },
      { weekday: 3, kind: "cardio", title: "dup", minutes: 20, exercises: [] },
      { weekday: 7, kind: "descanso", title: "Off", minutes: 30, exercises: [{ name: "x", dose: "" }] },
    ],
  });
  assert.equal(r.days.length, 7);
  assert.equal(r.days[2].title, "Fuerza");
  assert.equal(r.days[2].exercises[0].note, "");
  assert.equal(r.days[6].minutes, 0);
  assert.equal(r.days[6].exercises.length, 0);
  assert.equal(r.source, "ia");
});

test("hoyToca follows the saved routine", () => {
  const r = sanitizeRoutine({ days: [{ weekday: 2, kind: "fuerza", title: "Pierna", minutes: 55, exercises: [] }] });
  // 2027-01-05 is a Tuesday
  assert.equal(routineDayFor(r, "2027-01-05").title, "Pierna");
  const h = hoyToca("2027-01-05", r);
  assert.equal(h.kind, "gym");
  assert.ok(h.fromRoutine);
  assert.equal(hoyToca("2027-01-05").kind, "walk"); // old fixed plan: Tuesday is not gym
});

test("food targets: rest + active + 10%, minus deficit, never below rest", () => {
  assert.equal(Math.round(restingKcal(290, 180, 40)), 2245);
  const logs = [
    log("2026-12-20", { weightLb: 292 }),
    log("2026-12-27", { weightLb: 290.5, activeCalories: 600 }),
    log("2026-12-30", { activeCalories: 400 }),
    log("2027-01-01", { weightLb: 289, activeCalories: 50 }), // today: left out
  ];
  const s = suggestFoodTargets({ today: "2027-01-01", logs, heightCm: 180 });
  assert.equal(s.avgActiveKcal, 500);
  assert.equal(s.activeDays, 2);
  assert.equal(s.deficitKcal, 625);
  assert.equal(s.restKcal, Math.round(restingKcal(289, 180, 40)));
  assert.equal(s.dayKcal, Math.round((s.restKcal! + 500) * 1.1));
  assert.equal(s.calorieTarget! % 50, 0);
  assert.ok(s.calorieTarget! >= s.restKcal!);
  assert.equal(s.proteinTargetG, 190);
  assert.ok(s.ready);
  const none = suggestFoodTargets({ today: "2027-01-01", logs, heightCm: null });
  assert.equal(none.ready, false);
  assert.deepEqual(none.missing, ["tu estatura"]);
});

test("weight trend in lb per week", () => {
  const t = weightTrend([log("2026-12-01", { weightLb: 290 }), log("2026-12-15", { weightLb: 287 })]);
  assert.equal(t.lbPerWeek, -1.5);
  assert.equal(weightTrend([log("2026-12-01", { weightLb: 290 })]).lbPerWeek, null);
});
