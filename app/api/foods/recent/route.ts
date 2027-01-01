import { json, requireUser } from "@/lib/http";
import { getStore } from "@/lib/store";

export async function GET() {
  const denied = await requireUser();
  if (denied) return denied;
  return json({ foods: await getStore().listScannedFoods(12) });
}
