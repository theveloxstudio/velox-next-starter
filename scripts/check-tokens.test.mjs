import assert from "node:assert/strict";
import { test } from "node:test";

import { findRawColors } from "./check-tokens.mjs";

const fails = {
  "page.css": [
    ".a { color: #fff; }",
    ".a { color: #0A0B0Ccc; }",
    ".a { background: rgb(0 0 0 / 50%); }",
    ".a { color: oklch(0.5 0.1 250); }",
    ".a { border: 1px solid red; }",
    ".a { --brand: rebeccapurple; }",
    ".a { @apply bg-red-500; }",
    ".a { @apply text-[#123456]; }",
    `.a { background: url("data:image/svg+xml,<svg fill='%23fff'/>"); }`,
  ],
  "page.tsx": [
    'const a = <div className="bg-[#fff]" />;',
    'const a = <div className="hover:text-white" />;',
    'const a = <div className="border-t-slate-200" />;',
    'const a = <div className="shadow-[0_0_0_1px_rgb(0,0,0)]" />;',
    'const a = <div className="bg-[red]" />;',
    'const a = <div style={{ color: "tomato" }} />;',
    'const a = <div style={{ border: "1px solid #000" }} />;',
    'const a = <path fill="#000" />;',
    'const ring = "0 0 0 1px #000";',
    'const a = "#333";',
    "const a = `rgb(${r} 0 0)`;",
    'const stopColor = "navy";',
    'const a = <div className="bg-[var(--x,red)]" />;',
  ],
  "icon.svg": [
    '<path fill="#000"/>',
    '<path stroke="red"/>',
    '<path style="fill: red"/>',
    "<style>.a{fill:red}</style>",
  ],
  "theme.scss": ["a {}"],
};

const passes = {
  "page.css": [
    "/* #fff */ .a { color: var(--ink); }",
    ".a { color: color-mix(in oklab, var(--ink) 50%, transparent); }",
    ".a { fill: url(#fade); }",
    "#add .white { color: currentColor; }",
    ".a { grid-area: tan; }",
  ],
  "page.tsx": [
    "// #fff",
    "const a = <p>Red team closed #482 in white space</p>;",
    'const a = "Merged #482 after review";',
    'const a = <a href="#faq">Faq</a>;',
    'const a = <a href="#add">Add</a>;',
    'const a = <path fill="url(#fade)" />;',
    'const a = <div className="bg-ground text-ink-muted border-t" />;',
    'const label = "Black Friday";',
    'const fulfillmentNote = "Ships in a white box";',
    'const a = "Choose a color(s) from the lab(s)";',
    'const a = <a href="/#cafe">Cafe</a>;',
    'const a = <div className="grid-cols-[auto_1fr] data-[state=open]:flex" />;',
  ],
  "icon.svg": ['<path fill="currentColor"/>', '<use href="#add"/>'],
};

for (const [file, sources] of Object.entries(fails)) {
  for (const source of sources) {
    test(`fails ${file}: ${source}`, () => {
      assert.notDeepEqual(findRawColors(`src/${file}`, source), []);
    });
  }
}

for (const [file, sources] of Object.entries(passes)) {
  for (const source of sources) {
    test(`passes ${file}: ${source}`, () => {
      assert.deepEqual(findRawColors(`src/${file}`, source), []);
    });
  }
}

test("allows raw values in the token file only", () => {
  assert.deepEqual(findRawColors("src/styles/tokens.css", ":root { --a: #fff; }"), []);
  assert.notDeepEqual(findRawColors("src/app/tokens.css", ":root { --a: #fff; }"), []);
});

test("reports the line and column of a value", () => {
  const [hit] = findRawColors("src/page.tsx", '\nconst a = "bg-[#fff]";');
  assert.deepEqual(hit, { line: 2, column: 16, value: "#fff" });
});
