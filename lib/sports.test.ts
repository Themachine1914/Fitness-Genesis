import { test } from "node:test";
import assert from "node:assert/strict";
import { inferIndoor, inferSport, sportHas } from "./sports";

test("infers sports from Apple Health names", () => {
  assert.equal(inferSport("Traditional Strength Training"), "gym");
  assert.equal(inferSport("Outdoor Walk"), "walking");
  assert.equal(inferSport("Running"), "running");
  assert.equal(inferSport("Indoor Cycle"), "cycling");
  assert.equal(inferSport("Pool Swim"), "swimming");
  assert.equal(inferSport("Pádel"), "padel");
  assert.equal(inferSport("Basketball"), "basketball");
  assert.equal(inferSport("Brick workout"), "triathlon");
  assert.equal(inferSport("Yoga"), "other");
  assert.equal(inferSport("Entrenamiento de fuerza tradicional"), "gym");
  assert.equal(inferSport("Ciclismo en interiores"), "cycling");
  assert.equal(inferSport("Correr"), "running");
  assert.equal(inferSport("Baloncesto"), "basketball");
  assert.equal(inferSport("Caminar"), "walking");
  assert.equal(inferSport("Natación"), "swimming");
  assert.equal(inferSport("HIIT"), "gym");
});

test("indoor trainer is flagged for cycling", () => {
  assert.equal(inferIndoor("Indoor Cycle", "cycling"), true);
  assert.equal(inferIndoor("Outdoor Cycle", "cycling"), undefined);
  assert.equal(inferIndoor("Ciclismo en interiores", "cycling"), true);
});

test("sport-specific fields", () => {
  assert.equal(sportHas("gym", "distance"), false);
  assert.equal(sportHas("running", "pace"), true);
  assert.equal(sportHas("cycling", "indoor"), true);
  assert.equal(sportHas("swimming", "laps"), true);
});
