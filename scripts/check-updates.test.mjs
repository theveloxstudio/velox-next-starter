import assert from "node:assert/strict";
import { test } from "node:test";

import { findUnowned, findUnpinned, findVersionDrift, readOwners } from "./check-updates.mjs";

const manifest = { version: "0.2.0" };
const lockfile = { version: "0.2.0", packages: { "": { version: "0.2.0" } } };
const changelog = "# Changelog\n\n## 0.2.0\n\n## 0.1.0\n";

test("accepts exact versions, including a prerelease", () => {
  assert.deepEqual(findUnpinned({ dependencies: { a: "1.2.3" }, devDependencies: { b: "2.0.0-rc.1" } }), []);
});

test("reports ranges, tags and links", () => {
  const dependencies = { a: "^1.2.3", b: "~1.0.0", c: "latest", d: "1.x", e: "file:../e", f: ">=1.0.0" };
  assert.equal(findUnpinned({ dependencies }).length, 6);
});

test("accepts one version in all three files", () => {
  assert.deepEqual(findVersionDrift(manifest, lockfile, changelog), []);
});

test("reports a changelog that is behind", () => {
  assert.match(findVersionDrift(manifest, lockfile, "## 0.1.0\n")[0], /newest entry is 0\.1\.0/);
});

test("reports a lockfile that is behind", () => {
  const stale = { version: "0.2.0", packages: { "": { version: "0.1.0" } } };
  assert.match(findVersionDrift(manifest, stale, changelog)[0], /run npm install/);
});

const document = [
  "## Who owns what",
  "",
  "| Path | Owner | Notes |",
  "| --- | --- | --- |",
  "| `src/app/` | Yours | |",
  "| `package.json` | Shared | |",
  "",
  "## Next",
  "",
  "| `elsewhere` | Starter | |",
].join("\n");

test("reads only the ownership table", () => {
  assert.deepEqual(readOwners(document), [
    { path: "src/app/", owner: "Yours" },
    { path: "package.json", owner: "Shared" },
  ]);
});

test("reports a file that no row covers", () => {
  const files = ["src/app/page.tsx", "package.json", "package.json.bak", "src/apple.ts"];
  assert.deepEqual(findUnowned(files, readOwners(document)), [
    "package.json.bak has no owner in docs/updating.md",
    "src/apple.ts has no owner in docs/updating.md",
  ]);
});

test("fails when the table is missing", () => {
  assert.equal(findUnowned(["a"], readOwners("")).length, 1);
});

test("reports an owner it does not know", () => {
  assert.match(findUnowned([], [{ path: "a", owner: "Theirs" }])[0], /unknown owner/);
});
