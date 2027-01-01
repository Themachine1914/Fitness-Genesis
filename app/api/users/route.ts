import { json, requireAdmin, requireUser } from "@/lib/http";
import { createUser, getUser, listUsers, UserError } from "@/lib/users";

/** Me, and for the admin every account. */
export async function GET() {
  const who = await requireUser();
  if (who instanceof Response) return who;
  const me = await getUser(who.userId);
  return json({ me, users: me?.isAdmin ? await listUsers() : undefined });
}

/** Admin creates an account: { name, password }. */
export async function POST(req: Request) {
  const who = await requireAdmin();
  if (who instanceof Response) return who;
  const body = (await req.json().catch(() => null)) as { name?: string; password?: string } | null;
  try {
    const id = await createUser(body?.name ?? "", body?.password ?? "");
    return json({ id, users: await listUsers() });
  } catch (err) {
    if (err instanceof UserError) return json({ error: err.message }, 400);
    console.error("create user failed", err);
    return json({ error: "No se pudo crear la cuenta. ¿Ya corriste la migración 011?" }, 500);
  }
}
