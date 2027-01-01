import { NextResponse } from "next/server";
import { appPassword, passwordOk, SESSION_COOKIE, signSession } from "@/lib/auth";
import { OWNER_ID, slugifyUserId, verifyUserPassword } from "@/lib/users";

/** Genesis logs in with APP_PASSWORD (user empty or "genesis"); everyone else with their own account. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { user?: string; password?: string } | null;
  const password = body?.password ?? "";
  const userId = body?.user?.trim() ? slugifyUserId(body.user) : OWNER_ID;
  let ok = false;
  if (userId === OWNER_ID) {
    if (!appPassword()) {
      return NextResponse.json({ error: "Configura APP_PASSWORD en el servidor" }, { status: 500 });
    }
    ok = passwordOk(password);
  } else {
    ok = await verifyUserPassword(userId, password).catch(() => false);
  }
  if (!ok) {
    return NextResponse.json({ error: "Usuario o contraseña incorrectos" }, { status: 401 });
  }
  const token = await signSession(userId);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 40,
  });
  return res;
}
