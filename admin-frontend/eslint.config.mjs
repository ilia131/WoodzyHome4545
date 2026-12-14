import parser from "@typescript-eslint/parser";

const rules = { "no-debugger": "error", "no-dupe-keys": "error", "no-unreachable": "error", "no-constant-binary-expression": "error" };
export default [
  { ignores: [".next/**", "src/shared/**"] },
  { files: ["**/*.{ts,tsx}"], languageOptions: { parser }, rules },
  { files: ["**/*.mjs"], rules },
];
