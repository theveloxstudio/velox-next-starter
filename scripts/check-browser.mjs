// Serves the production build and tests every route at six widths.
// Run `npm run check:browser`, which builds first.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";

import {
  auditLayout,
  collectLinks,
  findMotion,
  hasElement,
  inspectFocus,
  settle,
} from "./browser-audit.mjs";

const WIDTHS = [1920, 1440, 1024, 768, 390, 320];
const HEIGHT = 900;
const GUTTER = 16;
const HIT_SIZE = 44;
const SHOTS = ".browser-check";

// Static routes come from the file system. Dynamic ones are reached by links.
function staticRoutes(directory = "src/app", segments = []) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      if (/^[_@[]/.test(entry.name)) return [];
      const next = /^\(.*\)$/.test(entry.name) ? segments : [...segments, entry.name];
      return staticRoutes(path.join(directory, entry.name), next);
    }
    return /^page\.[jt]sx?$/.test(entry.name) ? [`/${segments.join("/")}`] : [];
  });
}

const freePort = () =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

async function serve() {
  if (!existsSync(".next/BUILD_ID")) throw new Error("No production build. Run `npm run build` first.");
  const port = await freePort();
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    stdio: "ignore",
  });
  const origin = `http://localhost:${port}`;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (await fetch(origin).then(() => true, () => false)) return { server, origin };
    await wait(100);
  }
  server.kill();
  throw new Error("The server did not start within 10 seconds.");
}

async function launch() {
  try {
    const { chromium } = await import("playwright");
    return await chromium.launch();
  } catch (error) {
    throw new Error(`Cannot start the browser. Run \`npm ci\`, then \`npx playwright install chromium\`.\n${error.message}`, { cause: error });
  }
}

async function checkFocus(page, fail) {
  await page.evaluate(settle);
  for (;;) {
    await page.keyboard.press("Tab");
    // Lets a transition into view finish before the position is read.
    await wait(200);
    const focused = await page.evaluate(inspectFocus);
    if (!focused || focused.repeated) return;
    if (!focused.ring) fail("focus not visible", focused.element, "no outline or shadow");
    if (!focused.onScreen) fail("focus not visible", focused.element, "outside the screen");
  }
}

// Opens each popover, such as the phone menu, and audits what it reveals.
async function checkPopovers(page, fail) {
  for (const trigger of await page.locator("button[popovertarget]:visible").all()) {
    const id = await trigger.getAttribute("popovertarget");
    await trigger.click();
    await wait(400);
    const found = await page.evaluate(auditLayout, { scope: `[id="${id}"]`, gutter: GUTTER, hitSize: HIT_SIZE });
    for (const { check, element, detail } of found) fail(check, element, `${detail} (open #${id})`);
    await page.keyboard.press("Escape");
    await wait(400);
  }
}

async function checkRoute(browser, origin, route, width, failures) {
  const context = await browser.newContext({ viewport: { width, height: HEIGHT }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const fail = (check, element, detail) => failures.push({ route, width, check, element, detail });
  page.on("console", (message) => {
    if (message.type() === "error") fail("console error", "page", message.text());
  });
  page.on("pageerror", (error) => fail("console error", "page", error.message));

  const response = await page.goto(origin + route, { waitUntil: "networkidle" });
  // An error page is not the route, so nothing on it is worth testing.
  if (!response?.ok()) {
    fail("route", "page", `status ${response?.status()}`);
    await context.close();
    return [];
  }
  await page.evaluate(settle);
  await page.screenshot({ path: `${SHOTS}/${route.slice(1).replaceAll("/", "-") || "home"}-${width}.png`, fullPage: true });

  for (const { check, element, detail } of await page.evaluate(auditLayout, { scope: "body", gutter: GUTTER, hitSize: HIT_SIZE })) {
    fail(check, element, detail);
  }
  for (const detail of await page.evaluate(findMotion)) fail("reduced motion", "page", detail);
  const links = await page.evaluate(collectLinks);
  await checkPopovers(page, fail);
  await checkFocus(page, fail);

  await context.close();
  return links;
}

// A lone "#" is a planned page, which `release-check` handles.
async function checkLink(browser, origin, link) {
  if (link.href === "#") return null;
  const url = new URL(link.url);
  if (url.origin !== origin) return null;
  const page = await browser.newPage();
  try {
    const response = await page.goto(link.url);
    // A same-document fragment navigation has no response.
    if (response && !response.ok()) return `status ${response.status()}`;
    const id = decodeURIComponent(url.hash.slice(1));
    if (id && !(await page.evaluate(hasElement, id))) {
      return `no element with id "${id}"`;
    }
    return null;
  } finally {
    await page.close();
  }
}

async function main() {
  rmSync(SHOTS, { recursive: true, force: true });
  mkdirSync(SHOTS);
  const { server, origin } = await serve();
  let browser;
  try {
    browser = await launch();
    const failures = [];
    const routes = staticRoutes().sort();
    const checked = new Set();
    const links = new Map();

    // The list grows while it is read, so linked dynamic routes are tested too.
    for (const route of routes) {
      for (const width of WIDTHS) {
        for (const link of await checkRoute(browser, origin, route, width, failures)) {
          links.set(link.url, { ...link, route, width });
          const url = new URL(link.url);
          if (url.origin === origin && link.href !== "#" && !routes.includes(url.pathname)) routes.push(url.pathname);
        }
      }
      checked.add(route);
    }

    for (const link of links.values()) {
      const problem = await checkLink(browser, origin, link);
      if (problem) {
        failures.push({ route: link.route, width: link.width, check: "broken link", element: `<a href="${link.href}"> "${link.text}"`, detail: problem });
      }
    }

    if (checked.size === 0) throw new Error("No routes found in src/app.");
    if (failures.length > 0) {
      const lines = failures.map((f) => `  ${f.route} @${f.width}  ${f.check}: ${f.element}: ${f.detail}`);
      process.stderr.write(`check-browser: ${failures.length} failures\n${lines.join("\n")}\n`);
      process.exitCode = 1;
    } else {
      process.stdout.write(`check-browser: ${checked.size} routes at ${WIDTHS.length} widths passed. Screenshots in ${SHOTS}/.\n`);
    }
  } finally {
    await browser?.close();
    server.kill();
  }
}

await main();
