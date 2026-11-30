import catalog from "../data/products.json";

export const SHOP_SECTIONS = [
  { id: "carnes", label: "Carnes y pescado" },
  { id: "lacteos", label: "Lácteos y huevos" },
  { id: "frutas", label: "Frutas y vegetales" },
  { id: "granos", label: "Granos y víveres" },
  { id: "despensa", label: "Despensa" },
  { id: "bebidas", label: "Bebidas" },
] as const;

export type ShopSectionId = (typeof SHOP_SECTIONS)[number]["id"];

export type Product = {
  id: string;
  name: string;
  section: ShopSectionId;
  unit: string;
  priceRd: number;
  optionalAlcohol?: boolean;
  defaultQty?: number;
  perWeek?: boolean;
};

export function productsDisclaimer(): string {
  return catalog.disclaimer;
}

export function products(): Product[] {
  return catalog.items as Product[];
}

export function productById(id: string): Product | undefined {
  return products().find((p) => p.id === id);
}

export function alcoholProducts(): Product[] {
  return products().filter((p) => p.optionalAlcohol);
}

export function sectionLabel(id: ShopSectionId): string {
  return SHOP_SECTIONS.find((s) => s.id === id)?.label ?? id;
}

export function isShopSection(id: string): id is ShopSectionId {
  return SHOP_SECTIONS.some((s) => s.id === id);
}

/** Beers restock each week; a spirit bottle covers 1–2 weeks. */
export function alcoholDefaultQty(product: Product, weeks: number): number {
  const base = product.defaultQty ?? 1;
  if (product.perWeek === false) return base;
  if (product.unit === "botella" && base <= 1) return base;
  return base * weeks;
}

export function sanitizeBudgetRd(n: unknown): number | null {
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return null;
  return Math.min(500_000, Math.round(v));
}

export function sanitizeAlcoholShopping(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const allowed = new Set(alcoholProducts().map((p) => p.id));
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && allowed.has(id)))];
}
