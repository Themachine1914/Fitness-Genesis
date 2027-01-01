import { NextResponse } from "next/server";
import { bearerOk, bearerValue } from "./auth";
import { currentUserId } from "./session";
import { getStore } from "./store";
import { getUser, OWNER_ID, userIdForToken } from "./users";
import type { HealthStore } from "./types";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function unauthorized(message = "No autorizado") {
  return json({ error: message }, 401);
}

export type Who = { userId: string; store: HealthStore };

/** The logged-in person and their own store, or a 401 response. */
export async function requireUser(): Promise<Who | Response> {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  return { userId, store: getStore(userId) };
}

/** Like requireUser, but only for the admin (Genesis). */
export async function requireAdmin(): Promise<Who | Response> {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const user = await getUser(who.userId);
  if (!user?.isAdmin) return json({ error: "Solo el administrador puede hacer esto" }, 403);
  return who;
}

/** Bearer token: INGEST_TOKEN is Genesis's; each other person has their own token. */
export async function requireIngest(req: Request): Promise<Who | Response> {
  const header = req.headers.get("authorization");
  if (bearerOk(header)) return { userId: OWNER_ID, store: getStore(OWNER_ID) };
  const userId = await userIdForToken(bearerValue(header));
  if (!userId) return unauthorized("Token de ingesta inválido");
  return { userId, store: getStore(userId) };
}
