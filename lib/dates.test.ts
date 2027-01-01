import { test } from "node:test";
import assert from "node:assert/strict";
import { isoDay, isoStamp } from "./dates";

test("isoDay turns a Postgres date (Date at UTC midnight) into YYYY-MM-DD", () => {
  // postgres.js parses `date` columns like this; String(d).slice(0, 10) gave "Mon Nov 30".
  const fromPg = new Date(Date.UTC(2026, 10, 30));
  assert.equal(isoDay(fromPg), "2026-11-30");
});

test("isoDay keeps text dates as they are", () => {
  assert.equal(isoDay("2026-11-30"), "2026-11-30");
  assert.equal(isoDay("2026-11-30T00:00:00.000Z"), "2026-11-30");
});

test("isoStamp returns ISO text for Date and text values", () => {
  const d = new Date("2027-01-01T15:00:00.000Z");
  assert.equal(isoStamp(d), "2027-01-01T15:00:00.000Z");
  assert.equal(isoStamp("2027-01-01T15:00:00.000Z"), "2027-01-01T15:00:00.000Z");
  assert.equal(isoStamp(null), "");
});
