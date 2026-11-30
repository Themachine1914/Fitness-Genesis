import { test } from "node:test";
import assert from "node:assert/strict";
import { isPublicAsset } from "./public-paths";

test("icon and manifest files are public so iOS can fetch them without a session", () => {
  for (const path of [
    "/apple-touch-icon.png",
    "/apple-icon.png",
    "/apple-icon",
    "/icon.png",
    "/icon-192.png",
    "/icon-512.png",
    "/favicon-32.png",
    "/favicon.ico",
    "/manifest.webmanifest",
    "/manifest.json",
  ]) {
    assert.equal(isPublicAsset(path), true, path);
  }
  assert.equal(isPublicAsset("/"), false);
  assert.equal(isPublicAsset("/registro"), false);
  assert.equal(isPublicAsset("/comida"), false);
});
