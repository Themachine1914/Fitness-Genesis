import { json, requireUser } from "@/lib/http";

/** When the phone last sent Health data, so the app can show it and notice a new one arriving. */
export async function GET() {
  const who = await requireUser();
  if (who instanceof Response) return who;
  return json({ last: await who.store.lastHealthImport() });
}
