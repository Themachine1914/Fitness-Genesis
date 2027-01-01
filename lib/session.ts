import { cookies } from "next/headers";
import { SESSION_COOKIE, sessionUserId } from "./auth";
import { getUser, OWNER_ID } from "./users";

/** Logged-in user's id, or null. Accounts other than Genesis's must still exist. */
export async function currentUserId(): Promise<string | null> {
  const jar = await cookies();
  const id = await sessionUserId(jar.get(SESSION_COOKIE)?.value);
  if (!id) return null;
  if (id === OWNER_ID) return id;
  return (await getUser(id)) ? id : null;
}

export async function isLoggedIn(): Promise<boolean> {
  return (await currentUserId()) != null;
}
