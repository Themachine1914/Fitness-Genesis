import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "./auth";

export async function isLoggedIn(): Promise<boolean> {
  const jar = await cookies();
  return verifySession(jar.get(SESSION_COOKIE)?.value);
}

export async function requireSession(): Promise<boolean> {
  return isLoggedIn();
}
