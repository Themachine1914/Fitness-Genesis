import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

test("two people keep separate days, docs and workouts", async () => {
  process.env.DATA_DIR = await mkdtemp(path.join(os.tmpdir(), "bitacora-acc-"));
  const { jsonStoreFor } = await import("./store-json");
  const { mergeLogFields, parseIngest } = await import("./merge");
  const log = (steps: number) => mergeLogFields(undefined, parseIngest({ date: "2027-01-05", steps }).log, "apple_health");
  const wo = (type: string) => parseIngest({ date: "2027-01-05", workouts: [{ id: "w1", type, duration_min: 30 }] }).workouts[0];
  const a = jsonStoreFor("genesis");
  const b = jsonStoreFor("pareja");
  await a.upsertLog(log(100));
  await b.upsertLog(log(900));
  await a.upsertWorkout(wo("Strength"));
  await b.upsertWorkout(wo("Walking"));
  await a.putDoc("profile", { who: "a" });
  await b.putDoc("profile", { who: "b" });

  assert.equal((await a.getLog("2027-01-05"))?.steps, 100);
  assert.equal((await b.getLog("2027-01-05"))?.steps, 900);
  assert.equal((await a.listWorkouts("2027-01-05", "2027-01-05")).length, 1);
  assert.equal((await b.listWorkouts("2027-01-05", "2027-01-05")).length, 1);
  assert.equal((await a.listWorkouts("2027-01-05", "2027-01-05"))[0].sport, wo("Strength").sport);
  assert.equal((await b.listWorkouts("2027-01-05", "2027-01-05"))[0].sport, wo("Walking").sport);
  assert.equal((await a.getDoc("profile") as { who?: string })?.who, "a");
  assert.equal((await b.getDoc("profile") as { who?: string })?.who, "b");
});

test("users: passwords and tokens are hashed and map back to the right person", async () => {
  process.env.DATA_DIR = await mkdtemp(path.join(os.tmpdir(), "bitacora-usr-"));
  delete process.env.DATABASE_URL;
  const u = await import("./users");
  const id = await u.createUser("María José", "clave-larga-1");
  assert.equal(id, "maria-jose");
  assert.equal(await u.verifyUserPassword(id, "clave-larga-1"), true);
  assert.equal(await u.verifyUserPassword(id, "otra-clave"), false);
  assert.equal(await u.verifyUserPassword("genesis", "clave-larga-1"), false);
  await assert.rejects(u.createUser("maria jose", "clave-larga-2"), u.UserError);
  await assert.rejects(u.createUser("Otro", "corta"), u.UserError);
  const token = await u.rotateToken(id);
  assert.equal(await u.userIdForToken(token), id);
  assert.equal(await u.userIdForToken(token + "x"), undefined);
  const again = await u.rotateToken(id);
  assert.equal(await u.userIdForToken(token), undefined, "old token stops working");
  assert.equal(await u.userIdForToken(again), id);
});

test("goals: owner keeps his plan, others get editable defaults", async () => {
  const { goalsFor, OWNER_GOALS, personLine } = await import("./goals");
  assert.equal(goalsFor(true, {}, "2027-01-05").startWeightLb, OWNER_GOALS.startWeightLb);
  const g = goalsFor(false, { startWeightLb: 180, goalWeightLb: 150, weeks: 10, sex: "female", age: 35 }, "2027-01-05");
  assert.equal(g.startDate, "2027-01-05");
  assert.equal(g.endDate, "2027-03-15");
  assert.match(personLine(g), /mujer de 35 años/);
});

