import obsidianmd from "eslint-plugin-obsidianmd";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";

export default defineConfig(
  globalIgnores([
    "node_modules",
    ".obsidian-cache",
    "main.js",
    "*.config.mjs",
    "scripts",
    "package.json",
    "tsconfig.json",
    "versions.json",
  ]),
  {
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: {
        projectService: { allowDefaultProject: ["manifest.json"] },
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: [".json"],
      },
    },
  },
  ...obsidianmd.configs.recommended,
  {
    // Out of date: Obsidian 1.16 deprecated `instanceOf`, as `instanceof` now works across windows.
    rules: { "obsidianmd/prefer-instanceof": "off" },
  },
);
