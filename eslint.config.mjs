import { FlatCompat } from "@eslint/eslintrc";
import { defineConfig, globalIgnores } from "eslint/config";

// eslint-config-next 15 ships legacy (eslintrc-style) configs, so they are
// converted to flat config via FlatCompat. Do NOT import the
// "eslint-config-next/core-web-vitals" subpath directly: in this version it
// exports a legacy { extends } object, not a flat config array.
const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
});

const eslintConfig = defineConfig([
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
