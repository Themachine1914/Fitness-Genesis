import { jsonStore } from "./store-json";
import { pgStore } from "./store-pg";
import type { HealthStore } from "./types";

export function getStore(): HealthStore {
  if (process.env.DATABASE_URL) return pgStore;
  return jsonStore;
}

export function storageMode(): "postgres" | "json" {
  return process.env.DATABASE_URL ? "postgres" : "json";
}
