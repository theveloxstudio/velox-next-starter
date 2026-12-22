// Fails when a raw color value sits outside the token file.
// CSS and TypeScript are parsed, so comments and page text are never read.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import postcss from "postcss";
import ts from "typescript";

const TOKEN_FILE = "src/styles/tokens.css";
const SCANNED_DIRECTORIES = ["src", "public"];

const SCRIPT_FILE = /\.[cm]?[jt]sx?$/;
const DATA_FILE = /\.(svg|json|webmanifest|html)$/;
// Listed so that any other file type fails instead of passing unread.
const UNCHECKED_FILE = /\.(png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|mp4|webm|pdf|txt|md|xml)$|(^|\/)\.[^/]+$/i;

const HEX = /(?<![a-z0-9&])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![a-z0-9-])/gi;
// The first argument is checked too, so "color(s)" in a sentence is not a function.
const COLOR_FUNCTION =
  /(?<![a-z0-9-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\((?=\s*(?:[\d.+-]|$|none\b|from\s|var\(|calc\(|display-p3|srgb|rec2020|a98-rgb|prophoto|xyz))/gi;

const NAMED_COLORS = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet
  brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue
  darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange
  darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise
  darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen
  fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred
  indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
  lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen
  lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta
  maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
  mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin
  navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen
  paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple
  red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
  slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet
  wheat white whitesmoke yellow yellowgreen`.split(/\s+/),
);

const COLOR_WORDS = new Set(
  "accent background bg border caret color colors decoration fill filter gradient outline shadow stroke".split(" "),
);

// Matched by whole word, so "fulfillmentNote" does not count as "fill".
function isColorName(name) {
  const words = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z]+/);
  return name.startsWith("--") || words.some((word) => COLOR_WORDS.has(word));
}

// Read from the installed Tailwind, so a new palette is covered on upgrade.
function paletteClassPattern() {
  const theme = createRequire(import.meta.url).resolve("tailwindcss/theme.css");
  const families = new Set(
    [...readFileSync(theme, "utf8").matchAll(/--color-([a-z]+)-\d+:/g)].map((match) => match[1]),
  );
  const utilities =
    "bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|inset-ring|outline|decoration|divide|fill|stroke|from|via|to|shadow|inset-shadow|drop-shadow|text-shadow|accent|caret|placeholder";
  return new RegExp(
    `(?<![a-z0-9-])(?:${utilities})-(?:(?:${[...families].join("|")})-\\d{2,3}|white|black)(?![a-z0-9-])`,
    "g",
  );
}

const PALETTE_CLASS = paletteClassPattern();

const matches = (text, pattern) =>
  [...text.matchAll(pattern)].map((match) => ({ value: match[0], index: match.index }));

// Blanks a span without moving the text after it, so reported positions stay true.
const blank = (text, pattern) => text.replace(pattern, (span) => " ".repeat(span.length));

// url(#fade) points at an element id, not at a color.
const withoutReferences = (text) => blank(text, /url\(\s*['"]?#[^)]*\)/gi);

const literalColors = (text) => [...matches(text, HEX), ...matches(text, COLOR_FUNCTION)];

function namedColors(text) {
  const bare = blank(text, /var\(\s*--[\w-]+|--[\w-]+|url\([^)]*\)|(['"]).*?\1/gi);
  return matches(bare, /(?<![a-z0-9-])[a-z]+(?![a-z0-9(-])/gi).filter(({ value }) =>
    NAMED_COLORS.has(value.toLowerCase()),
  );
}

// Named colors inside arbitrary Tailwind values: bg-[red], [color:red].
function arbitraryNamedColors(text) {
  return matches(text, /(?<=-)\[[^\]]+\]|\[[a-z-]+:[^\]]+\]/g).flatMap(({ value, index }) =>
    matches(value, /(?<=[[_,(\s:])[a-z]+(?=[\]_,)\s/!])/gi)
      .filter((word) => NAMED_COLORS.has(word.value.toLowerCase()))
      .map((word) => ({ value: word.value, index: index + word.index })),
  );
}

const classColors = (text) => [...matches(text, PALETTE_CLASS), ...arbitraryNamedColors(text)];

const decodeEscapes = (text) => text.replace(/%23/g, "#").replace(/%28/g, "(");

function checkCss(source) {
  const found = [];
  const report = (node, hits) => {
    const { line, column } = node.source.start;
    for (const { value } of hits) found.push({ line, column, value });
  };

  postcss.parse(source).walk((node) => {
    if (node.type === "decl") {
      const value = withoutReferences(decodeEscapes(node.value));
      report(node, literalColors(value));
      if (isColorName(node.prop)) report(node, namedColors(value));
    } else if (node.type === "atrule" && node.name === "apply") {
      report(node, [...literalColors(node.params), ...classColors(node.params)]);
    }
  });

  return found;
}

// The attribute, property or variable a string is assigned to, if any.
function ownerName(node) {
  for (let current = node.parent; current; current = current.parent) {
    if (ts.isJsxAttribute(current) || ts.isPropertyAssignment(current) || ts.isVariableDeclaration(current)) {
      return current.name.getText().replace(/['"]/g, "");
    }
    if (ts.isBlock(current) || ts.isJsxElement(current)) return "";
  }
  return "";
}

// "#482" in a sentence is an issue number. It is a color when it stands alone,
// sits in a color context or shares a string with CSS syntax.
function isReference(hit, text, inColorContext) {
  return (
    /^#\d{3,4}$/.test(hit.value) &&
    !inColorContext &&
    text.trim() !== hit.value &&
    !/\[[^\]]*#|\d(?:px|rem|em)\b|gradient\(/.test(text)
  );
}

function checkScript(source, file) {
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const found = [];

  const inspect = (node) => {
    const owner = ownerName(node);
    // A link target is a URL, and its fragment is an element id.
    if (owner === "href") return;

    const text = withoutReferences(decodeEscapes(node.text));
    const inColorContext = isColorName(owner);
    const hits = [
      ...literalColors(text).filter((hit) => !isReference(hit, text, inColorContext)),
      ...classColors(text),
      ...(inColorContext ? namedColors(text) : []),
    ];

    for (const { value, index } of hits) {
      const position = sourceFile.getLineAndCharacterOfPosition(node.getStart() + 1 + index);
      found.push({ line: position.line + 1, column: position.character + 1, value });
    }
  };

  const visit = (node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) inspect(node);
    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return found;
}

// SVG, HTML and JSON are not parsed: literal values anywhere, and names where a
// style can carry them.
function checkData(source) {
  const links = /href=(['"]).*?\1/g;
  const styled = /<style[^>]*>[\s\S]*?<\/style>|(?:fill|stroke|color|style)\s*(?:=\s*(['"]).*?\1|:[^;}"'<]*)/gi;
  const text = withoutReferences(decodeEscapes(blank(source, links)));
  const named = matches(text, styled).flatMap((span) =>
    namedColors(blank(span.value, /^[^'"<]*['"]|['"]$/g)).map((hit) => ({
      value: hit.value,
      index: span.index + hit.index,
    })),
  );

  return [...literalColors(text), ...named].map(({ value, index }) => {
    const before = text.slice(0, index).split("\n");
    return { line: before.length, column: before.at(-1).length + 1, value };
  });
}

export function findRawColors(file, source) {
  if (file === TOKEN_FILE) return [];
  if (file.endsWith(".css")) return checkCss(source);
  if (SCRIPT_FILE.test(file)) return checkScript(source, file);
  if (DATA_FILE.test(file)) return checkData(source);
  if (UNCHECKED_FILE.test(file)) return [];
  return [{ line: 1, column: 1, value: "unsupported file type" }];
}

export function checkProject(root) {
  const files = SCANNED_DIRECTORIES.filter((directory) => existsSync(path.join(root, directory)))
    .flatMap((directory) =>
      readdirSync(path.join(root, directory), { recursive: true, withFileTypes: true })
        .filter((entry) => !entry.isDirectory())
        .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name))),
    )
    .map((file) => file.split(path.sep).join("/"))
    // The registry output is generated from src, which is scanned already.
    .filter((file) => !file.startsWith("public/r/"))
    .sort();

  const violations = files.flatMap((file) =>
    findRawColors(file, readFileSync(path.join(root, file), "utf8")).map((hit) => ({ file, ...hit })),
  );

  return { files, violations };
}

function main() {
  const { files, violations } = checkProject(process.cwd());

  // An empty scan means the check ran in the wrong place, which must not pass.
  if (files.length === 0) {
    process.stderr.write("check-tokens: no files found. Run it from the project root.\n");
    process.exitCode = 1;
  } else if (violations.length > 0) {
    const report = violations
      .map(({ file, line, column, value }) => `  ${file}:${line}:${column}  ${value}`)
      .join("\n");
    process.stderr.write(
      `check-tokens: raw color values outside ${TOKEN_FILE}\n${report}\n` +
        "Add a token to that file and use it here.\n",
    );
    process.exitCode = 1;
  } else {
    process.stdout.write(`check-tokens: ${files.length} files, no raw color values.\n`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
