// Plants one defect per page and expects the check that owns it to report it.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, describe, test } from "node:test";

import { checkLink, checkPage, launchBrowser } from "./browser-checks.mjs";

const page = (body, style = "") => `<!doctype html><html lang="en">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
<style>
  body { margin: 0; padding: 24px; font: 16px/1.5 sans-serif; }
  a, button { display: inline-flex; align-items: center; justify-content: center; min-width: 44px; min-height: 44px; }
  :focus-visible { outline: 2px solid; }
  [popover] { margin: 16px; inset: 80px 0 auto; width: auto; overflow-y: auto; }
  ${style}
</style>
<body>${body}</body></html>`;

// A header row with the starter's 24px gutter, spanning the screen.
const header = (content, style = "") =>
  `<header><div style="display:flex;align-items:center;margin:0 -24px;padding:0 24px;${style}">${content}</div></header>`;

const menu = (content) => `<button popovertarget="menu">Menu</button><div id="menu" popover>${content}</div>`;

// Patterns that look like defects and are not: a parked skip link, screen reader
// text, a code block that scrolls sideways, an ellipsis, cut decoration, a checkbox
// inside its label, abutting targets, a small control with a 44px hit area, a
// header row with auto and negative margins, and an ellipsis in a content header.
const clean = `${header('<a href="/" style="margin-left:-12px;padding:0 12px">Brand</a><button style="margin-left:auto">Start</button><span style="position:absolute;right:0;width:8px;height:8px"></span>')}
  <article><header style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis">A post title far too long for a phone, so it ends in an ellipsis on purpose</header></article>
  <a href="#start" style="position:fixed;top:8px;left:24px;transform:translateY(-200%)" onfocus="this.style.transform='none'" onblur="this.style.transform='translateY(-200%)'">Skip</a>
  <span style="position:absolute;width:1px;height:1px;overflow:hidden;white-space:nowrap">For screen readers</span>
  <pre style="overflow-x:auto">const aLineOfCode = "that is much wider than a phone screen and scrolls inside its own box";</pre>
  <h1 id="start">Title</h1><p>Read <a href="/" style="display:inline;min-height:0;min-width:0">the guide</a> first.</p>
  <div style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis">A title far too long for a phone, so it ends in an ellipsis on purpose</div>
  <div style="overflow:hidden;position:relative;height:40px"><div aria-hidden="true" style="position:absolute;left:-200px;width:900px;height:40px;background:silver"></div></div>
  <button>Save</button>
  <div><button style="display:flex">Above</button><button style="display:flex">Below</button></div>
  <button style="position:relative;display:block;margin:8px;min-width:0;min-height:0;width:30px;height:30px;padding:0;border:0">+<span style="position:absolute;inset:-7px"></span></button>
  <label style="display:flex;align-items:center;min-height:44px;width:200px"><input type="checkbox"> Agree</label>
  ${menu('<a href="/">Home</a>')}`;

const planted = [
  ["a wide box", "overflow", page('<div style="width:600px;height:20px">Wide</div>')],
  ["clipped page text", "overflow", page('<div style="width:100px;white-space:nowrap">A single line that keeps going far past the edge of a phone screen</div>', "body { overflow-x: hidden; }")],
  ["text cut off by its wrapper", "overflow", page('<div style="overflow:hidden"><div style="white-space:nowrap">A single line that keeps going far past the edge of a phone screen</div></div>')],
  ["a wide menu row", "overflow", page(menu('<div style="width:600px">Wide row</div>'))],
  ["a 43px button", "hit area", page('<button style="min-width:0;min-height:0;width:43px;height:43px;padding:0">Go</button>')],
  ["a covered button", "hit area", page('<button>Go</button><div style="position:relative;margin-top:-8px;height:20px;background:silver"></div>')],
  ["a 40px button", "hit area", page('<button style="min-height:40px;height:40px">Go</button>')],
  ["text near the edge", "screen gutter", page("<p>Edge</p>", "body { padding: 4px; }")],
  ["text near the edge inside a clipping wrapper", "screen gutter", page('<div style="overflow:hidden"><p>Edge</p></div>', "body { padding: 4px; }")],
  ["text near the edge inside an idle scroller", "screen gutter", page('<div style="overflow-x:auto"><p>Edge</p></div>', "body { padding: 4px; }")],
  ["a header wordmark ending in an ellipsis", "header fit", page(header('<a href="/" style="display:block;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">A product name much too long for the room it has</a><button style="flex-shrink:0;margin-left:auto">Start</button>'))],
  ["a header button 7px into the gutter", "header fit", page(header('<button style="flex-shrink:0;width:349px">Start</button>'))],
  ["a header button wider than its cell", "header fit", page(header('<div style="display:grid;grid-template-columns:100px"><button style="width:107px">Start</button></div>'))],
  ["stacked text", "text overlap", page('<p>First line</p><p style="margin-top:-38px">Second line</p>')],
  ["a shadowed button with no ring", "focus not visible", page("<button>Go</button>", "button { box-shadow: 0 1px 2px gray; } button:focus-visible { outline: none; }")],
  ["a menu link with no ring", "focus not visible", page(menu('<a href="/">Home</a>'), "[popover] a:focus-visible { outline: none; }")],
  ["a transition", "reduced motion", page("<button>Go</button>", "button { transition: color 1s; }")],
  ["a script animation", "reduced motion", page("<p>Spin</p><script>document.querySelector('p').animate({ opacity: [1, 0.5] }, { duration: 1000, iterations: Infinity })</script>")],
  ["a missing page icon", "broken link", page("<p>No icon</p>").replace('<link rel="icon" href="data:,">', "")],
  ["a script error", "console error", page("<script>console.error('planted')</script>")],
];

const files = { "/": page(clean), "/file.zip": "zip" };
planted.forEach(([, , html], index) => (files[`/planted/${index}`] = html));

let server;
let browser;
let origin;

before(async () => {
  server = createServer((request, response) => {
    const body = files[request.url];
    const type = request.url.endsWith(".zip") ? "application/zip" : "text/html; charset=utf-8";
    response.writeHead(body ? 200 : 404, { "content-type": type }).end(body ?? "Not found");
  });
  await new Promise((resolve) => server.listen(0, resolve));
  origin = `http://localhost:${server.address().port}`;
  browser = await launchBrowser();
});

after(async () => {
  await browser?.close();
  server.close();
});

describe("page checks", () => {
  test("a sound page passes", async () => {
    const { failures } = await checkPage(browser, `${origin}/`, 390);
    assert.deepEqual(failures, []);
  });

  planted.forEach(([name, check], index) => {
    test(`${name} fails as ${check}`, async () => {
      const { failures } = await checkPage(browser, `${origin}/planted/${index}`, 390);
      const reported = [...new Set(failures.map((failure) => failure.check))];
      assert.deepEqual(reported, [check], JSON.stringify(failures, null, 2));
    });
  });
});

describe("link check", () => {
  test("accepts a page, a fragment and a download", async () => {
    for (const path of ["/", "/#start", "/#top", "/file.zip"]) {
      assert.equal((await checkLink(browser, origin + path)).problem, null, path);
    }
  });

  test("reports a missing page and a missing fragment", async () => {
    assert.equal((await checkLink(browser, `${origin}/gone`)).problem, "status 404");
    assert.equal((await checkLink(browser, `${origin}/#gone`)).problem, 'no element with id "gone"');
  });
});
