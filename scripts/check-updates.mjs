// Guards what an update relies on: exact package versions, one version number
// in package.json, the lockfile and the changelog, and an owner for every file.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// A copy renamed in package.json is someone's own product, where unlisted files
// are expected, so ownership is enforced only under this name.
export const STARTER_NAME = "velox-next-starter";
const OWNERSHIP_DOC = "docs/updating.md";
const OWNERSHIP_HEADING = "Who owns what";
const OWNERS = new Set(["Yours", "Shared", "Starter", "Generated"]);
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];
const EXACT_VERSION = /^\d+\.\d+\.\d+(-[0-9a-z.-]+)?(\+[0-9a-z.-]+)?$/i;

export const findUnpinned = (manifest) =>
  DEPENDENCY_FIELDS.flatMap((field) =>
    Object.entries(manifest[field] ?? {})
      .filter(([, version]) => !EXACT_VERSION.test(version))
      .map(([name, version]) => `${field}: "${name}" is "${version}", not an exact version`),
  );

export function findVersionDrift(manifest, lockfile, changelog) {
  const { version } = manifest;
  if (!EXACT_VERSION.test(version ?? "")) return ['package.json needs a "version" as x.y.z'];

  const newest = changelog.match(/^## (\d+\.\d+\.\d+)/m)?.[1];
  const problems = [];
  if (newest !== version) {
    problems.push(`CHANGELOG.md: the newest entry is ${newest ?? "missing"}, package.json is ${version}`);
  }
  if (lockfile.version !== version || lockfile.packages?.[""]?.version !== version) {
    problems.push(`package-lock.json does not say ${version}: run npm install`);
  }
  return problems;
}

// Reads the rows of the ownership table as { path, owner }.
export function readOwners(document) {
  const section = document.split(/^## /m).find((part) => part.startsWith(`${OWNERSHIP_HEADING}\n`)) ?? "";
  return [...section.matchAll(/^\| `([^`]+)` \| (\w+) \|/gm)].map(([, entry, owner]) => ({ path: entry, owner }));
}

const covers = (entry, file) => (entry.endsWith("/") ? file.startsWith(entry) : file === entry);

export function findUnowned(files, owners) {
  if (owners.length === 0) return [`${OWNERSHIP_DOC} has no "${OWNERSHIP_HEADING}" table`];

  const unknown = owners
    .filter(({ owner }) => !OWNERS.has(owner))
    .map(({ path: entry, owner }) => `${OWNERSHIP_DOC}: "${entry}" has the unknown owner "${owner}"`);
  const unowned = files
    .filter((file) => !owners.some(({ path: entry }) => covers(entry, file)))
    .map((file) => `${file} has no owner in ${OWNERSHIP_DOC}`);
  return [...unknown, ...unowned];
}

// Only tracked files ship in a release. Returns null outside a git checkout.
function trackedFiles(root) {
  try {
    const output = execFileSync("git", ["ls-files", "-z"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const files = output.split("\0").filter(Boolean);
    return files.length > 0 ? files : null;
  } catch {
    return null;
  }
}

function main() {
  const root = process.cwd();
  const read = (file) => readFileSync(path.join(root, file), "utf8");
  const manifest = JSON.parse(read("package.json"));
  const isStarter = manifest.name === STARTER_NAME;
  const files = isStarter ? trackedFiles(root) : null;

  const problems = [
    ...findUnpinned(manifest),
    ...findVersionDrift(manifest, JSON.parse(read("package-lock.json")), read("CHANGELOG.md")),
    ...(files ? findUnowned(files, readOwners(read(OWNERSHIP_DOC))) : []),
  ];

  if (problems.length > 0) {
    process.stderr.write(`check-updates:\n  ${problems.join("\n  ")}\n`);
    process.exitCode = 1;
    return;
  }

  let ownership = "ownership not checked in a renamed copy";
  if (files) ownership = `${files.length} files have an owner`;
  else if (isStarter) ownership = "ownership not checked without tracked files";
  process.stdout.write(`check-updates: ${manifest.version}, packages pinned, ${ownership}.\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
