import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // A library has no pages/ directory, so this Pages Router rule only prints "Pages directory cannot be found".
  { rules: { "@next/next/no-html-link-for-pages": "off" } },
  globalIgnores(["dist/**", "node_modules/**"]),
]);
