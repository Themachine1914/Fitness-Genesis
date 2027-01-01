import { json, requireUser } from "@/lib/http";
import { loadProfile } from "@/lib/plan-docs";
import { sanitizeProfile } from "@/lib/profile";
import { getStore } from "@/lib/store";

export async function GET() {
  const denied = await requireUser();
  if (denied) return denied;
  return json({ profile: await loadProfile(getStore()) });
}

export async function PUT(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "JSON inválido" }, 400);
  const clean = sanitizeProfile(body);
  const data: Record<string, unknown> = { ...clean };
  delete data.updatedAt;
  try {
    const saved = await getStore().putDoc("profile", data);
    return json({ profile: sanitizeProfile(saved) });
  } catch (err) {
    console.error("profile save failed", err);
    return json({ error: "No se pudo guardar. ¿Ya corriste la migración 009 en Supabase?" }, 500);
  }
}
