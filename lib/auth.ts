import { timingSafeEqual } from "./utils";

export const SESSION_COOKIE = "bitacora_session";

function secret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.APP_PASSWORD ||
    process.env.INGEST_TOKEN ||
    "dev-bitacora-secret"
  );
}

export function appPassword(): string {
  return process.env.APP_PASSWORD || (process.env.NODE_ENV === "production" ? "" : "genesis");
}

export function ingestToken(): string {
  return process.env.INGEST_TOKEN || (process.env.NODE_ENV === "production" ? "" : "dev-ingest-token");
}

async function hmac(message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return bufferToB64url(sig);
}

function bufferToB64url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function strToB64url(value: string): string {
  return btoa(unescape(encodeURIComponent(value)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

function b64urlToStr(value: string): string {
  const pad = "=".repeat((4 - (value.length % 4)) % 4);
  const b64 = value.replaceAll("-", "+").replaceAll("_", "/") + pad;
  return decodeURIComponent(escape(atob(b64)));
}

export async function signSession(): Promise<string> {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 40;
  const payload = strToB64url(JSON.stringify({ sub: "genesis", exp }));
  const sig = await hmac(payload);
  return `${payload}.${sig}`;
}

export async function verifySession(token: string | undefined | null): Promise<boolean> {
  if (!token || !token.includes(".")) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expected = await hmac(payload);
  if (!timingSafeEqual(sig, expected)) return false;
  try {
    const data = JSON.parse(b64urlToStr(payload)) as { sub?: string; exp?: number };
    return data.sub === "genesis" && typeof data.exp === "number" && data.exp > Date.now();
  } catch {
    return false;
  }
}

export function passwordOk(input: string): boolean {
  const expected = appPassword();
  if (!expected) return false;
  return timingSafeEqual(input, expected);
}

export function bearerOk(header: string | null): boolean {
  const token = ingestToken();
  if (!token) return false;
  const value = header?.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return Boolean(value) && timingSafeEqual(value, token);
}
