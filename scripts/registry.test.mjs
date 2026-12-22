// Plants one contract defect at a time in a copy of a minimal project.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { tokenClasses } from "./check-install.mjs";
import { buildRegistry, checkContract, checkSite, findFixtures } from "./registry.mjs";

const folder = "src/components/library/sample-card";
const item = {
  name: "sample-card",
  type: "registry:component",
  title: "Sample card",
  description: "A card.",
  files: [{ path: "sample-card.tsx", type: "registry:component" }],
  meta: { version: "0.1.0" },
};
const component = [
  "export type SampleCardProps = { title: string };",
  "export function SampleCard({ title }: SampleCardProps) {",
  "  return <p>{title}</p>;",
  "}",
].join("\n");
const readme = ["Install", "Props", "States", "Accessibility", "Limits", "Changelog"]
  .map((heading) => `## ${heading}\n\n${{ Props: "| `title` | `string` |", Changelog: "- 0.1.0" }[heading] ?? "Text."}\n`)
  .join("\n");

const siteModule = (site) => `export const site = ${JSON.stringify(site)} as const;\n`;
const site = { name: "Acme", url: "https://acme.example" };

const valid = {
  "src/lib/site.ts": siteModule(site),
  "src/styles/tokens.css": ":root {}\n",
  "src/components/library/index.ts": 'import "./sample-card/demo";\nimport "./sample-card/registry-item.json";\n',
  [`${folder}/sample-card.tsx`]: component,
  [`${folder}/demo.tsx`]: 'import { SampleCard } from "./sample-card";\nexport default () => <SampleCard title="A" />;\n',
  [`${folder}/README.md`]: readme,
  [`${folder}/registry-item.json`]: JSON.stringify(item),
};

const roots = [];
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })));

function project(changes = {}) {
  const root = mkdtempSync(path.join(tmpdir(), "registry-test-"));
  roots.push(root);
  for (const [file, content] of Object.entries({ ...valid, ...changes })) {
    if (content === null) continue;
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), content);
  }
  return root;
}

test("a folder that follows the contract passes", () => {
  assert.deepEqual(checkContract(project()), []);
});

const defects = [
  ["a missing demo", { [`${folder}/demo.tsx`]: null }, "demo.tsx is missing"],
  ["missing docs", { [`${folder}/README.md`]: null }, "README.md is missing"],
  ["a repository alias", { [`${folder}/sample-card.tsx`]: `import "@/lib/site";\n${component}` }, "alias"],
  ["an unlisted package", { [`${folder}/sample-card.tsx`]: `import "zod";\n${component}` }, '"zod"'],
  ["an unlisted file", { [`${folder}/extra.ts`]: "export {};" }, "extra.ts is not listed"],
  ["a utility that does not ship", { [`${folder}/sample-card.tsx`]: `${component}\nconst a = "hit-area";` }, "hit-area"],
  ["an untyped component", { [`${folder}/sample-card.tsx`]: "export function SampleCard() { return null; }" }, "SampleCardProps"],
  [
    "an undocumented prop",
    { [`${folder}/sample-card.tsx`]: component.replace("title: string", "title: string; tone?: string") },
    'prop "tone"',
  ],
  [
    "a floating dependency",
    { [`${folder}/registry-item.json`]: JSON.stringify({ ...item, dependencies: ["zod@^4"] }) },
    "not pinned",
  ],
  ["an unregistered demo", { "src/components/library/index.ts": "" }, "index.ts does not import"],
];

// An undocumented prop must be found however the props type is written.
const propShapes = [
  ["a Readonly wrapper", "export type SampleCardProps = Readonly<{ title: string; tone?: string }>;"],
  ["a union", "export type SampleCardProps = { title: string } | { tone: string };"],
  ["a local type", "type Own = { title: string; tone?: string };\nexport type SampleCardProps = Own;"],
  ["a local base interface", "interface Own { tone?: string }\nexport interface SampleCardProps extends Own { title: string }"],
];
for (const [shape, declaration] of propShapes) {
  const source = component.replace("export type SampleCardProps = { title: string };", declaration);
  defects.push([`an undocumented prop in ${shape}`, { [`${folder}/sample-card.tsx`]: source }, 'prop "tone"']);
}

for (const [name, changes, expected] of defects) {
  test(`fails on ${name}`, () => {
    const problems = checkContract(project(changes)).join("\n");
    assert.ok(problems.includes(expected), `expected "${expected}" in:\n${problems}`);
  });
}

test("builds installable items with their content and drops removed ones", async () => {
  const root = project();
  mkdirSync(path.join(root, "public/r"), { recursive: true });
  writeFileSync(path.join(root, "public/r/removed.json"), "{}");

  assert.deepEqual(await buildRegistry(root), ["velox-tokens", "sample-card"]);
  const built = JSON.parse(readFileSync(path.join(root, "public/r/sample-card.json"), "utf8"));
  assert.equal(built.files[0].content, component);
  assert.equal(built.files[0].target, "@components/library/sample-card/sample-card.tsx");
  assert.equal(existsSync(path.join(root, "public/r/removed.json")), false);
});

test("names the registry after the site, not the starter", async () => {
  const root = project();
  assert.deepEqual(await checkSite(root), []);
  await buildRegistry(root);
  const index = JSON.parse(readFileSync(path.join(root, "public/r/registry.json"), "utf8"));
  assert.equal(index.name, site.name);
  assert.equal(index.homepage, site.url);
});

const siteDefects = [
  ["a missing name", siteModule({ url: site.url }), 'has no "name"'],
  ["a blank name", siteModule({ ...site, name: " " }), 'has no "name"'],
  ["a missing address", siteModule({ name: site.name }), 'needs "url"'],
  ["an address without a scheme", siteModule({ ...site, url: "acme.example" }), 'needs "url"'],
  ["an address that is not a web page", siteModule({ ...site, url: "mailto:a@acme.example" }), 'needs "url"'],
  ["a runtime import", `import "./routes";\n${siteModule(site)}`, "type imports only"],
];

for (const [name, source, expected] of siteDefects) {
  test(`fails on a site with ${name}`, async () => {
    const problems = (await checkSite(project({ "src/lib/site.ts": source }))).join("\n");
    assert.ok(problems.includes(expected), `expected "${expected}" in:\n${problems}`);
  });
}

test("reports fixtures so a release can refuse them", () => {
  assert.deepEqual(findFixtures(project()), []);
  const marked = JSON.stringify({ ...item, meta: { version: "0.1.0", fixture: true } });
  assert.deepEqual(findFixtures(project({ [`${folder}/registry-item.json`]: marked })), ["sample-card"]);
});

test("finds the token classes a source relies on", () => {
  const tokens = "--color-ink: a; --color-edge: a; --color-edge-subtle: a; --radius-object: a; --text-small: a;";
  const source = 'className="rounded-object border-edge-subtle text-small text-ink hover:text-ink bg-ink/50 p-4"';
  assert.deepEqual(tokenClasses(tokens, source), ["border-edge-subtle", "rounded-object", "text-ink", "text-small"]);
});
