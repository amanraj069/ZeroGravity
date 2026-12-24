import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";
import sonarjs from "eslint-plugin-sonarjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  // pawl: enforced rules start
  { plugins: { sonarjs }, rules: { "sonarjs/no-dead-store": "error", "sonarjs/no-nested-template-literals": "error" } },
  // pawl: enforced rules end
];

export default eslintConfig;
