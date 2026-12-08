import { defineConfig } from "eslint/config";

export default defineConfig([
  {
    ignores: ["dist/*", "android/**", "node_modules/**"],
  },
]);
