import { NextResponse } from "next/server";
import { bearerOk } from "./auth";
import { isLoggedIn } from "./session";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function unauthorized(message = "No autorizado") {
  return json({ error: message }, 401);
}

export async function requireUser() {
  if (!(await isLoggedIn())) return unauthorized();
  return null;
}

export function requireIngest(req: Request) {
  if (!bearerOk(req.headers.get("authorization"))) {
    return unauthorized("Token de ingesta inválido");
  }
  return null;
}
