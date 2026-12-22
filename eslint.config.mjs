// Composed from the individual plugins: eslint-config-next bundles plugins that
// do not support ESLint 10, and ESLint 9 is no longer maintained.
import js from "@eslint/js";
import next from "@next/eslint-plugin-next";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([".next/", ".netlify/", "next-env.d.ts"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [next.configs["core-web-vitals"], reactHooks.configs.flat.recommended],
  },
  {
    files: ["**/*.mjs"],
    languageOptions: { globals: globals.node },
  },
  {
    // These functions run inside the page under test.
    files: ["scripts/browser-audit.mjs"],
    languageOptions: { globals: globals.browser },
  },
]);
