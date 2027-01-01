import { normalizeBarcode } from "@/lib/barcode";
import { json, requireUser } from "@/lib/http";
import { LabelAiError, readLabel } from "@/lib/label-ai";
import { getStore } from "@/lib/store";

export const maxDuration = 60;

/** Reads the nutrition label photo of a product Open Food Facts doesn't have, and saves it under its code. */
export async function POST(req: Request) {
  const denied = await requireUser();
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as { code?: string; image?: string } | null;
  const code = normalizeBarcode(body?.code ?? "");
  if (!code) return json({ error: "Falta el código del producto." }, 400);
  if (!body?.image || body.image.length < 100) return json({ error: "Falta la foto de la etiqueta." }, 400);
  try {
    const food = await readLabel(code, body.image);
    const stored = await getStore()
      .putScannedFood(food)
      .catch((err) => {
        console.error("scanned food save failed", err);
        return food;
      });
    return json({ food: stored });
  } catch (err) {
    const status = err instanceof LabelAiError ? err.status : 503;
    console.error(JSON.stringify({ tag: "label-ai", status }));
    return json({ error: err instanceof Error ? err.message : "Error leyendo la etiqueta" }, status);
  }
}
