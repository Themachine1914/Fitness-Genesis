import { test } from "node:test";
import assert from "node:assert/strict";
import { menuItemById } from "./menu";
import { alcoholProducts, productById } from "./products";
import { aggregateShopping, budgetStatus, roundShopQty } from "./shopping";

test("shopping list is deterministic and grouped by Nacional section", () => {
  const a = aggregateShopping({ from: "2026-11-30", weeks: 1 });
  const b = aggregateShopping({ from: "2026-11-30", weeks: 1 });
  assert.deepEqual(
    a.items.map((i) => [i.productId, i.qty, i.lineTotalRd]),
    b.items.map((i) => [i.productId, i.qty, i.lineTotalRd]),
  );
  assert.ok(a.totalRd > 1500);
  const ids = new Set(a.sections.map((s) => s.id));
  assert.ok(ids.has("carnes"));
  assert.ok(ids.has("frutas"));
  assert.ok(ids.has("granos"));
  assert.equal(a.alcoholTotalRd, 0);
  assert.equal(a.items.some((i) => i.optionalAlcohol), false);
});

test("two-week list is larger than one week", () => {
  const one = aggregateShopping({ from: "2026-11-30", weeks: 1 });
  const two = aggregateShopping({ from: "2026-11-30", weeks: 2 });
  assert.ok(two.totalRd > one.totalRd);
  assert.equal(two.days, 14);
});

test("ingredient quantities aggregate across the week", () => {
  const list = aggregateShopping({ from: "2026-11-30", weeks: 1 });
  const eggs = list.items.find((i) => i.productId === "huevos");
  assert.ok(eggs && eggs.qty >= 4, `eggs qty ${eggs?.qty}`);
  const chicken = list.items.find((i) => i.productId === "pechuga_pollo");
  assert.ok(chicken && chicken.qty > 0);
});

test("optional alcohol is off until toggled, then priced in RD$", () => {
  const off = aggregateShopping({ from: "2026-11-30", weeks: 1 });
  const on = aggregateShopping({
    from: "2026-11-30",
    weeks: 1,
    includeAlcohol: ["michelob_ultra"],
  });
  assert.equal(
    off.items.some((i) => i.productId === "michelob_ultra"),
    false,
  );
  const ultra = on.items.find((i) => i.productId === "michelob_ultra");
  assert.ok(ultra);
  assert.equal(ultra!.qty, 6);
  assert.ok(on.alcoholTotalRd >= ultra!.lineTotalRd);
  assert.ok(productById("michelob_ultra")?.priceRd);
});

test("budget remaining and over", () => {
  const list = aggregateShopping({ from: "2026-11-30", weeks: 1 });
  const under = budgetStatus(list.totalRd, list.totalRd + 400, 1);
  assert.equal(under.over, false);
  assert.equal(under.remainingRd, 400);
  const over = budgetStatus(list.totalRd, 200, 1);
  assert.equal(over.over, true);
  assert.ok((over.remainingRd ?? 0) < 0);
  const twoWeek = budgetStatus(1000, 500, 2);
  assert.equal(twoWeek.budgetRd, 1000);
});

test("roundShopQty uses counts vs pounds", () => {
  assert.equal(roundShopQty(2.2, "u."), 2);
  assert.equal(roundShopQty(0.9, "lb"), 1);
  assert.equal(roundShopQty(0.4, "lb"), 0.5);
});

test("meal ingredients resolve to known Nacional products", () => {
  const lunch = menuItemById("alm-pollo-arroz-habichuelas");
  assert.ok(lunch?.ingredients?.length);
  for (const ing of lunch!.ingredients!) {
    assert.ok(productById(ing.productId), ing.productId);
  }
  const beers = alcoholProducts().map((p) => p.id);
  for (const id of ["michelob_ultra", "presidente_light", "corona_light", "heineken_silver", "bud_light", "tequila_blanco"]) {
    assert.ok(beers.includes(id), id);
  }
});
