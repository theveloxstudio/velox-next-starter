// Installs the built registry files into a new, empty Next.js app with the shadcn
// CLI and builds it. Needs the network. Run `npm run check:install`.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { componentNames, LIBRARY, OUTPUT, pascalCase, TOKENS_ITEM } from "./registry.mjs";

const SHADCN = "shadcn@4.24.1";
const PACKAGES = {
  dependencies: ["next", "react", "react-dom"],
  devDependencies: ["@tailwindcss/postcss", "@types/node", "@types/react", "@types/react-dom", "tailwindcss", "typescript"],
};

// Utilities a source takes from the token contract. A build passes even when
// they produce no CSS, so each one is looked up in the built stylesheet.
export function tokenClasses(tokens, source) {
  const prefixes = { color: "(?:bg|text|border)", radius: "rounded", text: "text", shadow: "shadow" };
  const found = Object.entries(prefixes).flatMap(([group, prefix]) => {
    const names = [...tokens.matchAll(new RegExp(`--${group}-([a-z]+(?:-[a-z]+)*):`, "g"))].map((match) => match[1]);
    if (names.length === 0) return [];
    const pattern = new RegExp(`(?<=["'\`\\s])${prefix}-(?:${names.join("|")})(?![\\w/:-])`, "g");
    return source.match(pattern) ?? [];
  });
  return [...new Set(found)].sort();
}

function appFiles(root) {
  const starter = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
  const pinned = (kind) =>
    Object.fromEntries(PACKAGES[kind].map((name) => [name, starter.dependencies[name] ?? starter.devDependencies[name]]));
  const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

  return {
    "package.json": json({
      name: "velox-install-check",
      private: true,
      type: "module",
      scripts: { build: "next build" },
      dependencies: pinned("dependencies"),
      devDependencies: pinned("devDependencies"),
    }),
    "tsconfig.json": readFileSync(path.join(root, "tsconfig.json"), "utf8"),
    "postcss.config.mjs": 'export default { plugins: { "@tailwindcss/postcss": {} } };\n',
    "components.json": json({
      $schema: "https://ui.shadcn.com/schema.json",
      style: "new-york",
      rsc: true,
      tsx: true,
      tailwind: { config: "", css: "src/app/globals.css", baseColor: "neutral", cssVariables: true },
      aliases: {
        components: "@/components",
        utils: "@/lib/utils",
        ui: "@/components/ui",
        lib: "@/lib",
        hooks: "@/hooks",
      },
    }),
    "src/app/globals.css": '@import "tailwindcss";\n@import "../styles/velox-tokens.css";\n',
    "src/app/layout.tsx": [
      'import "./globals.css";',
      "",
      "export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {",
      '  return <html lang="en"><body>{children}</body></html>;',
      "}",
      "",
    ].join("\n"),
  };
}

function run(command, args, cwd) {
  const { status, error } = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });
  if (status !== 0) throw new Error(`\`${command} ${args.join(" ")}\` failed${error ? `: ${error.message}` : ""}`);
}

const write = (app, file, content) => {
  mkdirSync(path.dirname(path.join(app, file)), { recursive: true });
  writeFileSync(path.join(app, file), content);
};

function install(root, app, names) {
  for (const [file, content] of Object.entries(appFiles(root))) write(app, file, content);
  run("npm", ["install", "--no-audit", "--no-fund"], app);

  const items = [TOKENS_ITEM, ...names].map((name) => path.join(root, OUTPUT, `${name}.json`));
  run("npx", ["--yes", SHADCN, "add", ...items, "--yes"], app);

  // Each file must land where the item says.
  for (const item of items) {
    for (const file of JSON.parse(readFileSync(item, "utf8")).files) {
      const installed = path.join(app, file.target.replace("@components/", "src/components/").replace("~/", ""));
      if (!existsSync(installed)) throw new Error(`${file.target} was not installed`);
    }
  }

  // The demo renders the installed component with real props.
  const imports = names.map((name) => {
    const folder = `components/library/${name}`;
    cpSync(path.join(root, LIBRARY, name, "demo.tsx"), path.join(app, "src", folder, "demo.tsx"));
    return `import ${pascalCase(name)}Demo from "@/${folder}/demo";`;
  });
  const demos = names.map((name) => `<${pascalCase(name)}Demo />`).join("");
  write(app, "src/app/page.tsx", `${imports.join("\n")}\n\nexport default function Page() {\n  return <main>${demos}</main>;\n}\n`);

  run("npm", ["run", "build"], app);
}

function missingStyles(root, app, names) {
  const tokens = readFileSync(path.join(root, "src/styles/tokens.css"), "utf8");
  const sources = names.map((name) => readFileSync(path.join(app, "src/components/library", name, `${name}.tsx`), "utf8"));
  const css = readdirSync(path.join(app, ".next/static"), { recursive: true })
    .filter((file) => file.endsWith(".css"))
    .map((file) => readFileSync(path.join(app, ".next/static", file), "utf8"))
    .join("\n");
  const classes = tokenClasses(tokens, sources.join("\n"));
  return { classes, missing: classes.filter((name) => !new RegExp(`\\.${name}(?![\\w-])`).test(css)) };
}

function main() {
  const root = process.cwd();
  const names = componentNames(root);
  if (names.length === 0) throw new Error("No component to install.");

  const app = mkdtempSync(path.join(tmpdir(), "velox-install-"));
  try {
    install(root, app, names);
    const { classes, missing } = missingStyles(root, app, names);
    if (missing.length > 0) throw new Error(`The app built without styles for: ${missing.join(", ")}`);
    process.stdout.write(
      `check-install: ${names.join(", ")} installed and built; ${classes.length} token classes styled.\n`,
    );
    rmSync(app, { recursive: true, force: true });
  } catch (error) {
    throw new Error(`${error.message}\nThe app is kept at ${app}`, { cause: error });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`check-install: ${error.message}\n`);
    process.exitCode = 1;
  }
}
