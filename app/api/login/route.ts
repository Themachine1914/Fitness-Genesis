import { NextResponse } from "next/server";
import { appPassword, passwordOk, SESSION_COOKIE, signSession } from "@/lib/auth";

export async function POST(req: Request) {
  if (!appPassword()) {
    return NextResponse.json(
      { error: "Configura APP_PASSWORD en el servidor" },
      { status: 500 },
    );
  }
  const body = (await req.json().catch(() => null)) as { password?: string } | null;
  if (!passwordOk(body?.password ?? "")) {
    return NextResponse.json({ error: "Contraseña incorrecta" }, { status: 401 });
  }
  const token = await signSession();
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
