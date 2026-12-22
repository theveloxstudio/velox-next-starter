import ts from "typescript";

// Imports a TypeScript source outside the Next.js build, for a module that has
// type imports only. Transpiled here so it runs on every supported Node version.
export function loadTs(source) {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}
