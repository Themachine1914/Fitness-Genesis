import { json, requireUser } from "@/lib/http";
import { getUser, setUserPassword, UserError } from "@/lib/users";

/** { password } changes your own; the admin can pass { id, password } to reset someone's. */
export async function POST(req: Request) {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const body = (await req.json().catch(() => null)) as { id?: string; password?: string } | null;
  const target = body?.id && body.id !== who.userId ? body.id : who.userId;
  if (target !== who.userId && !(await getUser(who.userId))?.isAdmin) {
    return json({ error: "Solo el administrador puede cambiar la contraseña de otro" }, 403);
  }
  if (!(await getUser(target))) return json({ error: "No existe esa cuenta" }, 404);
  try {
    await setUserPassword(target, body?.password ?? "");
    return json({ ok: true });
  } catch (err) {
    if (err instanceof UserError) return json({ error: err.message }, 400);
    console.error("set password failed", err);
    return json({ error: "No se pudo cambiar la contraseña." }, 500);
  }
}
