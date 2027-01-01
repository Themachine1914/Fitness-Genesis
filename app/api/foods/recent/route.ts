import { json, requireUser } from "@/lib/http";

export async function GET() {
  const who = await requireUser();
  if (who instanceof Response) return who;
  return json({ foods: await who.store.listScannedFoods(12) });
}
