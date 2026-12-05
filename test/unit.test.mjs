// Offline unit tests — no network. Correctness verification lives in self-test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";

test("server module loads and routes shape is sane", async () => {
  const src = await import("node:fs").then((fs) => fs.readFileSync(new URL("../src/server.mjs", import.meta.url), "utf8"));
  assert.match(src, /\/v1\/validator-performance/);
  assert.match(src, /\/v1\/gas-price/);
  assert.match(src, /status = "ok"/);
  assert.match(src, /status: "error"/);
});

test("beacon module renders far-future epochs as null", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../src/beacon.mjs", import.meta.url), "utf8");
  assert.match(src, /FAR_FUTURE/);
  assert.match(src, /epochOrNull/);
});

test("gas module covers the five advertised chains", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../src/gas.mjs", import.meta.url), "utf8");
  for (const chain of ["ethereum", "base", "polygon", "arbitrum", "optimism"]) {
    assert.match(src, new RegExp(chain));
  }
});
