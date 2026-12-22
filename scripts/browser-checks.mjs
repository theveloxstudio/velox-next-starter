// The checks for one page at one width, and for one link. check-browser.mjs
// runs them over the built site; the tests run them over planted defects.
import {
  auditLayout,
  collectLinks,
  findMotion,
  focusedElement,
  hasElement,
  iconUrl,
  installHelpers,
  nextStop,
  popoverIds,
  settle,
} from "./browser-audit.mjs";

export const WIDTHS = [1920, 1440, 1024, 768, 390, 320];
const HEIGHT = 900;
const LIMITS = { gutter: 16, hitSize: 44 };
// Room around a control for a ring drawn outside its box.
const RING_ROOM = 8;
const MAX_STOPS = 500;

export async function launchBrowser() {
  try {
    const { chromium } = await import("playwright");
    return await chromium.launch();
  } catch (error) {
    throw new Error(
      `Cannot start the browser. Run \`npm ci\`, then \`npx playwright install chromium\` (on Linux add \`--with-deps\`).\n${error.message}`,
      { cause: error },
    );
  }
}

// Compares the pixels around a control with and without focus. Reading styles
// instead would pass any control that always has a shadow.
async function focusProblem(page, stop) {
  const view = page.viewportSize();
  const x = Math.max(0, stop.left - RING_ROOM);
  const y = Math.max(0, stop.top - RING_ROOM);
  const width = Math.min(view.width, stop.right + RING_ROOM) - x;
  const height = Math.min(view.height, stop.bottom + RING_ROOM) - y;
  if (width <= 0 || height <= 0) return "outside the screen";

  const shoot = () => page.screenshot({ clip: { x, y, width, height }, animations: "disabled" });
  const element = await page.evaluateHandle(focusedElement);
  const focused = await shoot();
  await element.evaluate((node) => node.blur());
  const blurred = await shoot();
  await element.evaluate((node) => node.focus({ preventScroll: true }));
  await element.dispose();
  return focused.equals(blurred) ? "nothing changes on screen (no ring, or covered)" : null;
}

// Tabs through the page, or through one panel, and returns how far it got.
async function walkFocus(page, fail, within) {
  for (let count = 0; count < MAX_STOPS; count += 1) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(nextStop, within);
    if (!stop) return count;
    const problem = await focusProblem(page, stop);
    if (problem) fail("focus not visible", stop.element, problem);
  }
  fail("focus order", "page", `no end after ${MAX_STOPS} Tab presses`);
  return MAX_STOPS;
}

async function auditState(page, scope, fail) {
  for (const { check, element, detail } of await page.evaluate(auditLayout, { scope, ...LIMITS })) {
    fail(check, element, detail);
  }
  for (const { element, detail } of await page.evaluate(findMotion)) fail("reduced motion", element, detail);
  return page.evaluate(collectLinks);
}

// Opens each popover, such as the phone menu, from the keyboard and gives what
// it reveals the same checks as the page.
async function checkPopovers(page, fail, screenshot) {
  const ids = await page.evaluate(popoverIds);
  const links = [];

  for (const id of ids) {
    await page.evaluate(settle);
    await page.locator(`button[popovertarget="${id}"]:visible`).first().focus();
    await page.keyboard.press("Enter");
    const panel = `[id="${id}"]`;
    if (!(await page.locator(`${panel}:popover-open`).count())) {
      fail("popover", `#${id}`, "does not open from the keyboard");
      continue;
    }

    if (screenshot) await page.screenshot({ path: `${screenshot}-${id}.png`, animations: "disabled" });
    links.push(...(await auditState(page, panel, (check, element, detail) => fail(check, element, `${detail} (open #${id})`))));
    const controls = await page.locator(`${panel} :is(a[href], button, input, select, textarea)`).count();
    if ((await walkFocus(page, fail, panel)) === 0 && controls > 0) {
      fail("focus order", `#${id}`, "Tab does not reach the open panel");
    }
    await page.locator(panel).evaluate((node) => node.matches(":popover-open") && node.hidePopover());
  }
  return links;
}

// Headless Chromium never requests the icon, so its 404 reaches no console here.
async function checkIcon(page, fail) {
  const url = await page.evaluate(iconUrl);
  const response = await fetch(url);
  await response.body?.cancel();
  if (!response.ok) fail("broken link", "page icon", `status ${response.status} (${new URL(url).pathname})`);
}

// `screenshot` is a path without extension; leave it out to save no images.
export async function checkPage(browser, url, width, screenshot) {
  const context = await browser.newContext({ viewport: { width, height: HEIGHT }, reducedMotion: "reduce" });
  await context.addInitScript(installHelpers);
  const page = await context.newPage();
  const failures = [];
  const links = [];
  const fail = (check, element, detail) => failures.push({ width, check, element, detail });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const source = message.location().url;
    fail("console error", "page", `${message.text().split("\n")[0]}${source && source !== url ? ` (${source})` : ""}`);
  });
  page.on("pageerror", (error) => fail("console error", "page", error.message.split("\n")[0]));

  try {
    const response = await page.goto(url, { waitUntil: "networkidle" });
    // An error page is not the route, so nothing on it is worth testing.
    if (!response?.ok()) {
      failures.length = 0;
      fail("route", "page", `status ${response?.status()}`);
    } else {
      await page.evaluate(settle);
      if (screenshot) await page.screenshot({ path: `${screenshot}.png`, fullPage: true, animations: "disabled" });
      await checkIcon(page, fail);
      links.push(...(await auditState(page, "body", fail)));
      await walkFocus(page, fail);
      links.push(...(await checkPopovers(page, fail, screenshot)));
    }
  } catch (error) {
    // One broken page is a failure to report, not a reason to lose the run.
    fail("check stopped", "page", error.message.split("\n")[0]);
  } finally {
    await context.close();
  }
  return { failures, links };
}

// Returns what a same-origin address serves, and why it is broken if it is.
export async function checkLink(browser, url) {
  const target = new URL(url);
  const response = await fetch(target);
  await response.body?.cancel();
  if (!response.ok) return { problem: `status ${response.status}`, isPage: false };

  const isPage = response.headers.get("content-type")?.startsWith("text/html") ?? false;
  const id = decodeURIComponent(target.hash.slice(1));
  // "#top" scrolls to the top without a matching element.
  if (!isPage || !id || id.toLowerCase() === "top") return { problem: null, isPage };

  const page = await browser.newPage();
  try {
    await page.goto(url, { waitUntil: "networkidle" });
    const exists = await page.evaluate(hasElement, id);
    return { problem: exists ? null : `no element with id "${id}"`, isPage };
  } finally {
    await page.close();
  }
}
