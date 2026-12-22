// Serves the production build and tests every route at six widths.
// Run `npm run check:browser`, which builds first.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";

import { checkLink, checkPage, launchBrowser, WIDTHS } from "./browser-checks.mjs";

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
    stdio: ["ignore", "ignore", "pipe"],
  });
  let log = "";
  server.stderr.on("data", (chunk) => (log += chunk));
  const origin = `http://localhost:${port}`;
  for (let attempt = 0; attempt < 100 && server.exitCode === null; attempt += 1) {
    if (await fetch(origin).then(() => true, () => false)) return { server, origin };
    await wait(100);
  }
  server.kill();
  throw new Error(`The server did not start.\n${log}`);
}

// Visits every route, adding the pages that links lead to as it finds them.
async function crawl(browser, origin) {
  const routes = staticRoutes().sort();
  const failures = [];
  const targets = new Map();

  for (const route of routes) {
    const name = route.slice(1).replaceAll("/", "-") || "home";
    const results = await Promise.all(
      WIDTHS.map((width) => checkPage(browser, origin + route, width, `${SHOTS}/${name}-${width}`)),
    );
    for (const [index, result] of results.entries()) {
      failures.push(...result.failures.map((failure) => ({ route, ...failure })));
      for (const { href, url, text } of result.links) {
        // A lone "#" is a planned page, which `release-check` handles.
        if (href === "#" || new URL(url).origin !== origin) continue;
        if (!targets.has(url)) targets.set(url, await checkLink(browser, url));
        const { problem, isPage } = targets.get(url);
        const { pathname } = new URL(url);
        if (problem) {
          failures.push({ route, width: WIDTHS[index], check: "broken link", element: `<a href="${href}"> "${text}"`, detail: problem });
        } else if (isPage && !routes.includes(pathname)) {
          routes.push(pathname);
        }
      }
    }
  }
  return { routes, failures };
}

// One line per defect, listing every width that shows it.
function formatFailures(failures) {
  const defects = new Map();
  for (const { route, width, check, element, detail } of failures) {
    const line = `${check}: ${element}: ${detail}`;
    const key = `${route}\n${line}`;
    if (!defects.has(key)) defects.set(key, { route, line, widths: new Set() });
    defects.get(key).widths.add(width);
  }
  return [...defects.values()].map(({ route, line, widths }) => `  ${route} @${[...widths].join(",")}  ${line}`);
}

async function main() {
  rmSync(SHOTS, { recursive: true, force: true });
  mkdirSync(SHOTS);
  const { server, origin } = await serve();
  let browser;
  try {
    browser = await launchBrowser();
    const { routes, failures } = await crawl(browser, origin);
    if (routes.length === 0) throw new Error("No routes found in src/app.");

    if (failures.length > 0) {
      const lines = formatFailures(failures);
      process.stderr.write(`check-browser: ${lines.length} defects\n${lines.join("\n")}\n`);
      process.exitCode = 1;
    } else {
      const count = `${routes.length} ${routes.length === 1 ? "route" : "routes"}`;
      process.stdout.write(`check-browser: ${count} at ${WIDTHS.length} widths passed. Screenshots in ${SHOTS}/.\n`);
    }
  } finally {
    await browser?.close();
    server.kill();
  }
}

try {
  await main();
} catch (error) {
  process.stderr.write(`check-browser: ${error.message}\n`);
  process.exitCode = 1;
}
