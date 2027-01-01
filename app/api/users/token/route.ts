import { json, requireUser } from "@/lib/http";
import { OWNER_ID, rotateToken } from "@/lib/users";

/** New phone token for the logged-in person. Shown once; the old one stops working. */
export async function POST() {
  const who = await requireUser();
  if (who instanceof Response) return who;
  if (who.userId === OWNER_ID) {
    return json({ error: "Tu iPhone usa el token de Vercel (INGEST_TOKEN); no hace falta otro." }, 400);
  }
  try {
    return json({ token: await rotateToken(who.userId) });
  } catch (err) {
    console.error("rotate token failed", err);
    return json({ error: "No se pudo crear el token." }, 500);
  }
}
