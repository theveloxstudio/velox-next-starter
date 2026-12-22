// Holds every component folder to the contract, then writes the registry files
// that `shadcn add` installs. Item and index follow the schemas at
// https://ui.shadcn.com/docs/registry/registry-item-json and /registry-json.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

import { loadTs } from "./load-ts.mjs";

export const LIBRARY = "src/components/library";
export const OUTPUT = "public/r";
export const TOKENS_ITEM = "velox-tokens";
const TOKEN_FILE = "src/styles/tokens.css";
const SITE_FILE = "src/lib/site.ts";
const SCHEMAS = "https://ui.shadcn.com/schema";

const REQUIRED_FILES = ["demo.tsx", "README.md", "registry-item.json"];
const HEADINGS = ["Install", "Props", "States", "Accessibility", "Limits", "Changelog"];
// Every Next.js app already has these, so an item does not list them.
const PROVIDED = new Set(["react", "react-dom", "next"]);

export const pascalCase = (name) => name.replace(/(^|-)([a-z0-9])/g, (_, __, letter) => letter.toUpperCase());

const packageName = (specifier) =>
  specifier.split("/").slice(0, specifier.startsWith("@") ? 2 : 1).join("/");

export const componentNames = (root) =>
  existsSync(path.join(root, LIBRARY))
    ? readdirSync(path.join(root, LIBRARY), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort()
    : [];

const isExported = (node) =>
  ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);

// These keep the members of the type they wrap.
const WRAPPERS = new Set(["Partial", "Readonly", "Required"]);

// The component's own props: literal members and types declared in the same file.
// Imported and inherited element types are not listed one by one.
function readExports(source, pascal) {
  const file = ts.createSourceFile("component.tsx", source, ts.ScriptTarget.Latest, true);
  const declared = new Map(
    file.statements
      .filter((node) => ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node))
      .map((node) => [node.name.text, node]),
  );
  const props = new Set();
  const seen = new Set();

  const collect = (node) => {
    if (ts.isPropertySignature(node)) props.add(node.name.getText().replace(/['"]/g, ""));
    else if (ts.isTypeAliasDeclaration(node)) collect(node.type);
    else if (ts.isInterfaceDeclaration(node)) {
      node.members.forEach(collect);
      node.heritageClauses?.forEach((clause) => clause.types.forEach(collect));
    } else if (ts.isTypeReferenceNode(node) || ts.isExpressionWithTypeArguments(node)) {
      const name = (node.typeName ?? node.expression).getText();
      if (WRAPPERS.has(name)) node.typeArguments?.forEach(collect);
      else if (declared.has(name) && !seen.has(name)) {
        seen.add(name);
        collect(declared.get(name));
      }
    } else if (
      ts.isTypeLiteralNode(node) ||
      ts.isIntersectionTypeNode(node) ||
      ts.isUnionTypeNode(node) ||
      ts.isParenthesizedTypeNode(node)
    ) {
      ts.forEachChild(node, collect);
    }
  };

  const exported = file.statements.filter(isExported);
  const propsType = declared.get(`${pascal}Props`);
  const hasProps = exported.includes(propsType);
  if (hasProps) collect(propsType);

  return {
    hasComponent: exported.some((node) => ts.isFunctionDeclaration(node) && node.name?.text === pascal),
    props: hasProps ? [...props] : null,
  };
}

// An installed file may only import what the buyer's app will also have.
function checkImports(source, file, shipped, dependencies) {
  return ts.preProcessFile(source, true, true).importedFiles.flatMap(({ fileName }) => {
    if (fileName.startsWith(".")) {
      const target = path.posix.join(path.posix.dirname(file), fileName);
      const found = ["", ".ts", ".tsx"].some((extension) => shipped.includes(target + extension));
      return found ? [] : [`${file} imports "${fileName}", which the item does not ship`];
    }
    if (fileName.startsWith("@/") || fileName.startsWith("#")) {
      return [`${file} imports "${fileName}", an alias that exists only in this repository`];
    }
    const name = packageName(fileName);
    return PROVIDED.has(name) || dependencies.includes(name)
      ? []
      : [`${file} imports "${name}", which is not in "dependencies"`];
  });
}

function checkComponent(root, name, index) {
  const folder = path.join(root, LIBRARY, name);
  const read = (file) => readFileSync(path.join(folder, file), "utf8");

  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name)) return ["the folder name is not kebab-case"];
  if (name === TOKENS_ITEM || name === "registry") return ["the name is reserved for a registry file"];

  const missing = [`${name}.tsx`, ...REQUIRED_FILES].filter((file) => !existsSync(path.join(folder, file)));
  if (missing.length > 0) return missing.map((file) => `${file} is missing`);

  let item;
  try {
    item = JSON.parse(read("registry-item.json"));
  } catch (error) {
    return [`registry-item.json is not valid JSON: ${error.message}`];
  }

  const problems = [];
  for (const key of ["type", "title", "description"]) {
    if (!item[key]) problems.push(`registry-item.json has no "${key}"`);
  }
  if (item.name !== name) problems.push(`registry-item.json "name" is not "${name}"`);
  const version = item.meta?.version;
  if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) problems.push('registry-item.json needs "meta.version" as x.y.z');

  const shipped = (item.files ?? []).map((file) => file.path);
  if (!shipped.includes(`${name}.tsx`)) problems.push(`"files" does not list ${name}.tsx`);

  const present = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));
  for (const file of shipped) {
    if (!present.includes(file) || REQUIRED_FILES.includes(file)) problems.push(`"files" cannot list ${file}`);
  }
  for (const file of present) {
    if (!shipped.includes(file) && !REQUIRED_FILES.includes(file)) problems.push(`${file} is not listed in "files"`);
  }

  const dependencies = item.dependencies ?? [];
  for (const dependency of dependencies) {
    if (!/^(@[^/]+\/)?[^@]+@\d+\.\d+\.\d+$/.test(dependency)) {
      problems.push(`dependency "${dependency}" is not pinned to an exact version`);
    }
  }
  const dependencyNames = dependencies.map((dependency) => dependency.slice(0, dependency.lastIndexOf("@")));

  for (const file of shipped.filter((entry) => present.includes(entry))) {
    const source = read(file);
    problems.push(...checkImports(source, file, shipped, dependencyNames));
    // `hit-area` is defined in globals.css, which is not installed.
    if (/(?<![\w-])hit-area(?![\w-])/.test(source)) problems.push(`${file} uses "hit-area", which does not ship`);
  }
  problems.push(...checkImports(read("demo.tsx"), "demo.tsx", shipped, dependencyNames));

  const pascal = pascalCase(name);
  const { hasComponent, props } = readExports(read(`${name}.tsx`), pascal);
  if (!hasComponent) problems.push(`${name}.tsx does not export function ${pascal}`);
  if (props === null) problems.push(`${name}.tsx does not export the type ${pascal}Props`);

  const readme = read("README.md");
  const section = (heading) => readme.split(/^## /m).find((part) => part.startsWith(`${heading}\n`));
  for (const heading of HEADINGS) {
    if (!section(heading)) problems.push(`README.md has no "## ${heading}" section`);
  }
  for (const prop of props ?? []) {
    if (!section("Props")?.includes(`| \`${prop}\` |`)) problems.push(`README.md does not document the prop "${prop}"`);
  }
  if (version && !section("Changelog")?.includes(version)) problems.push(`README.md changelog has no ${version}`);

  for (const file of ["demo", "registry-item.json"]) {
    if (!index.includes(`"./${name}/${file}"`)) problems.push(`${LIBRARY}/index.ts does not import ./${name}/${file}`);
  }
  return problems;
}

export function checkContract(root) {
  const indexFile = path.join(root, LIBRARY, "index.ts");
  const index = existsSync(indexFile) ? readFileSync(indexFile, "utf8") : "";
  return componentNames(root).flatMap((name) =>
    checkComponent(root, name, index).map((problem) => `${name}: ${problem}`),
  );
}

const readItem = (root, name) =>
  JSON.parse(readFileSync(path.join(root, LIBRARY, name, "registry-item.json"), "utf8"));

const loadSite = async (root) => (await loadTs(readFileSync(path.join(root, SITE_FILE), "utf8"))).site;

const isWebAddress = (value) => URL.canParse(value) && /^https?:$/.test(new URL(value).protocol);

// The registry publishes these two, and shadcn rejects an index without them.
export async function checkSite(root) {
  let site;
  try {
    site = await loadSite(root);
  } catch (error) {
    // Node names the whole data URL the file was loaded from, which helps nobody.
    const reason = error.message.split(' from "data:')[0];
    return [`${SITE_FILE} did not load (it takes type imports only): ${reason}`];
  }
  const problems = [];
  if (!site?.name?.trim()) problems.push(`${SITE_FILE} has no "name"`);
  if (!isWebAddress(site?.url)) problems.push(`${SITE_FILE} needs "url" as an http or https address`);
  return problems;
}

// Fixtures prove the path and never reach a release.
export const findFixtures = (root) => componentNames(root).filter((name) => readItem(root, name).meta?.fixture);

function tokensItem(root) {
  return {
    name: TOKENS_ITEM,
    type: "registry:item",
    title: "Velox tokens",
    description: "The color, type, spacing, radius and shadow contract the components read.",
    docs: 'Import it after tailwindcss in your global stylesheet: @import "../styles/velox-tokens.css";',
    files: [
      {
        path: TOKEN_FILE,
        type: "registry:file",
        target: "~/src/styles/velox-tokens.css",
        content: readFileSync(path.join(root, TOKEN_FILE), "utf8"),
      },
    ],
  };
}

function componentItem(root, name) {
  const item = readItem(root, name);
  return {
    ...item,
    files: item.files.map((file) => ({
      path: `${LIBRARY}/${name}/${file.path}`,
      type: file.type,
      target: `@components/library/${name}/${file.path}`,
      content: readFileSync(path.join(root, LIBRARY, name, file.path), "utf8"),
    })),
  };
}

export async function buildRegistry(root) {
  const { name, url } = await loadSite(root);
  const items = [tokensItem(root), ...componentNames(root).map((name) => componentItem(root, name))];
  const output = path.join(root, OUTPUT);
  // Cleared first, so a removed component leaves no installable file behind.
  rmSync(output, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });

  const write = (file, value) => writeFileSync(path.join(output, file), `${JSON.stringify(value, null, 2)}\n`);
  for (const item of items) write(`${item.name}.json`, { $schema: `${SCHEMAS}/registry-item.json`, ...item });
  write("registry.json", {
    $schema: `${SCHEMAS}/registry.json`,
    name,
    homepage: url,
    // `$schema` belongs to a whole file, so it is dropped from each indexed item.
    items: items.map(({ files, ...item }) => ({
      ...item,
      $schema: undefined,
      files: files.map(({ path: file, type, target }) => ({ path: file, type, target })),
    })),
  });
  return items.map((item) => item.name);
}

const count = (total, noun) => `${total} ${noun}${total === 1 ? "" : "s"}`;

async function main(release) {
  const root = process.cwd();
  const problems = [...(await checkSite(root)), ...checkContract(root)];
  if (problems.length > 0) {
    process.stderr.write(`registry: ${count(problems.length, "problem")}\n  ${problems.join("\n  ")}\n`);
    process.exitCode = 1;
    return;
  }

  if (release) {
    const fixtures = findFixtures(root);
    if (fixtures.length > 0) {
      process.stderr.write(`registry: remove these fixtures before a release\n  ${fixtures.join("\n  ")}\n`);
      process.exitCode = 1;
    }
    return;
  }

  const names = await buildRegistry(root);
  process.stdout.write(`registry: ${count(names.length, "item")} written to ${OUTPUT}/.\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main(process.argv.includes("--release"));
