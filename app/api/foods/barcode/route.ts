import { fromOpenFoodFacts, normalizeBarcode, sanitizeScannedFood } from "@/lib/barcode";
import { json, requireUser } from "@/lib/http";
import { getStore } from "@/lib/store";

const OFF_FIELDS = "code,product_name,product_name_es,generic_name,brands,serving_size,serving_quantity,nutriments";

async function lookupOpenFoodFacts(code: string) {
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`, {
    headers: { "User-Agent": "Bitacora/1.0 (app personal de nutricion)" },
    signal: AbortSignal.timeout(7000),
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Food Facts ${res.status}`);
  return fromOpenFoodFacts(code, await res.json());
}

/** Looks up a code: first what he scanned before, then Open Food Facts (saved for next time). */
export async function GET(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const code = normalizeBarcode(new URL(req.url).searchParams.get("code") ?? "");
  if (!code) return json({ error: "Ese código no es válido. Revisa los números." }, 400);
  const store = getStore();
  const saved = await store.getScannedFood(code);
  if (saved) return json({ found: true, food: saved, from: "guardado" });
  try {
    const food = await lookupOpenFoodFacts(code);
    console.log(JSON.stringify({ tag: "barcode", from: "off", found: Boolean(food) }));
    if (!food) return json({ found: false, code });
    const stored = await store.putScannedFood(food).catch((err) => {
      console.error("scanned food save failed", err);
      return food;
    });
    return json({ found: true, food: stored, from: "off" });
  } catch (err) {
    console.error(JSON.stringify({ tag: "barcode", from: "off", error: String(err) }));
    return json({ found: false, code, offline: true });
  }
}

/** Saves his corrections. */
export async function PUT(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as { food?: unknown } | null;
  const food = sanitizeScannedFood(body?.food ? { ...(body.food as object), source: "manual" } : null);
  if (!food) return json({ error: "Faltan las calorías o el código." }, 400);
  try {
    return json({ food: await getStore().putScannedFood(food) });
  } catch (err) {
    console.error("scanned food save failed", err);
    return json({ error: "No se pudo guardar. ¿Ya corriste la migración 010 en Supabase?" }, 500);
  }
}
