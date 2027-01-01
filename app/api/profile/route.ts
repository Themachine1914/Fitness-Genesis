import { json, requireUser } from "@/lib/http";
import { loadProfile } from "@/lib/plan-docs";
import { sanitizeProfile } from "@/lib/profile";

export async function GET() {
  const who = await requireUser();
  if (who instanceof Response) return who;
  return json({ profile: await loadProfile(who.store) });
}

export async function PUT(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "JSON inválido" }, 400);
  const clean = sanitizeProfile(body);
  const data: Record<string, unknown> = { ...clean };
  delete data.updatedAt;
  try {
    const saved = await who.store.putDoc("profile", data);
    return json({ profile: sanitizeProfile(saved) });
  } catch (err) {
    console.error("profile save failed", err);
    return json({ error: "No se pudo guardar. ¿Ya corriste la migración 009 en Supabase?" }, 500);
  }
}
