import assert from "node:assert/strict";
import { test } from "node:test";

import { findPlanned, loadRoutes } from "./release-check.mjs";

const built = { label: "Home", status: "built", href: "/" };

test("passes when every entry is built", () => {
  assert.deepEqual(findPlanned({ home: built }), []);
});

test("reports a planned entry", () => {
  const pricing = { label: "Pricing", status: "planned", href: "#" };
  assert.deepEqual(findPlanned({ home: built, pricing }), ["Pricing"]);
});

test("reports a built entry that still points to #", () => {
  assert.deepEqual(findPlanned({ docs: { label: "Docs", status: "built", href: "#" } }), ["Docs"]);
});

test("reads a TypeScript route map", async () => {
  const source = 'import type { Route } from "next";\nexport const routes = { home: { href: "/" as Route } };';
  assert.deepEqual(await loadRoutes(source), { home: { href: "/" } });
});
