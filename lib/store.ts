import { jsonStoreFor } from "./store-json";
import { pgStoreFor } from "./store-pg";
import type { HealthStore } from "./types";

/** The store of one person. Every read and write is limited to that person. */
export function getStore(userId: string): HealthStore {
  if (process.env.DATABASE_URL) return pgStoreFor(userId);
  return jsonStoreFor(userId);
}

export function storageMode(): "postgres" | "json" {
  return process.env.DATABASE_URL ? "postgres" : "json";
}
