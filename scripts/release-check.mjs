// The release gate for navigation: no header or footer entry may still be planned.
// A built entry that points to a missing page fails the type check instead.
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const ROUTE_MAP = "src/lib/routes.ts";

export function findPlanned(routes) {
  return Object.values(routes)
    .filter((entry) => entry.status !== "built" || entry.href === "#")
    .map((entry) => entry.label);
}

// Transpiled here so the check runs on every supported Node version.
export async function loadRoutes(source) {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const url = `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`;
  const { routes } = await import(url);
  return routes;
}

async function main() {
  const routes = await loadRoutes(readFileSync(path.join(process.cwd(), ROUTE_MAP), "utf8"));
  const total = Object.keys(routes ?? {}).length;
  const planned = findPlanned(routes ?? {});

  // An empty map means the check read the wrong thing, which must not pass.
  if (total === 0) {
    process.stderr.write(`release-check: no entries found in ${ROUTE_MAP}.\n`);
    process.exitCode = 1;
  } else if (planned.length > 0) {
    process.stderr.write(
      `release-check: ${planned.length} of ${total} entries are still planned\n` +
        planned.map((label) => `  ${label}`).join("\n") +
        `\nBuild each page, then set its entry to "built" in ${ROUTE_MAP}.\n`,
    );
    process.exitCode = 1;
  } else {
    process.stdout.write(`release-check: all ${total} entries are built.\n`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
