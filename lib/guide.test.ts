import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { GUIDE, GUIDE_GROUPS, searchGuide } from "./guide";

const root = path.join(import.meta.dirname, "..");
function sources(dir: string): string[] {
  return readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? sources(path.join(dir, f.name)) : f.name.endsWith(".tsx") && !/guia|guide/.test(path.join(dir, f.name)) ? [path.join(dir, f.name)] : [],
  );
}

test("every button the guide names is still on a screen", () => {
  const screens = [...sources("app"), ...sources("components")].map((f) => readFileSync(path.join(root, f), "utf8")).join("\n").replace(/\s+/g, " ");
  for (const t of GUIDE)
    for (const s of [...t.steps, t.note ?? ""])
      for (const [, label] of s.matchAll(/\*\*(.+?)\*\*/g)) {
        // As text between tags, inside quotes, or before a value ("Volver a {…}").
        const shown = [`>${label}`, `> ${label}`, `"${label}"`, ` ${label} <`, ` ${label} {`, ` ${label}.`].some((x) => screens.includes(x));
        assert.ok(shown, `"${label}" (${t.id}) ya no está en la app: corrige la guía`);
      }
});

test("every link opens a real screen and every topic is in a group", () => {
  const ids = GUIDE.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const t of GUIDE) {
    assert.ok(GUIDE_GROUPS.some((g) => g.area === t.area), t.id);
    if (t.link) assert.ok(existsSync(path.join(root, "app", t.link.href.split("#")[0], "page.tsx")), t.link.href);
  }
});

test("search ignores accents and finds by everyday words", () => {
  const first = (q: string) => searchGuide(q).map((t) => t.id);
  assert.ok(first("sincronizar reloj").includes("sincronizar"));
  assert.ok(first("PRESION").includes("presion"));
  assert.ok(first("borrar comida").includes("corregir-comida"));
  assert.ok(first("empezar de cero").includes("de-cero"));
  assert.equal(first("xyzabc").length, 0);
  assert.equal(first("  ").length, GUIDE.length);
});
