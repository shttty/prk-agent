import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

// UI text lives in i18n/locales/: a CJK string, template or JSX text elsewhere is a hardcoded label.
// Covers the directories migrated so far; it becomes all of web/ once every batch is done.
const CJK = "[\\u3000-\\u303f\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef]";
const CJK_MESSAGE = "Put UI text in web/i18n/locales and read it with t().";
const UI_TEXT_MIGRATED = [
  "shell/page/banners/**",
  "workbench/store/messages/**",
  "sessions/**",
  "shell/**",
  "workbench/**",
  "design-system/**",
  "workspace/**",
  "chat/composer/**",
  "chat/ask/**",
  "chat/ask-alert/**",
  "chat/background-tasks/**",
  "chat/extension-ui/**",
  "monitor/**",
  "instances/**",
  "settings/dialog/**",
  "settings/entries/**",
  "settings/gateway-restart/**",
  "settings/list-page/**",
  "settings/main-space/**",
  "settings/memory/**",
  "settings/soul/**",
  "settings/theme-library/**",
  "settings/artifacts/**",
  "settings/capabilities/**",
  "settings/plugins/**",
  "settings/provider-auth/**",
  "settings/provider-policy/**",
  "settings/subsessions/**",
  "settings/select/**",
  "chat/transcript/**",
  "chat/conversation/**",
  "chat/code/**",
  "chat/thread/**",
  "chat/markdown/**",
  "chat/references/**",
  "chat/memory-notice/**",
  "chat/session-usage/**",
];

const reactHookRules = {
  "react-hooks/rules-of-hooks": "error",
  "react-hooks/exhaustive-deps": "error",
};

export default tseslint.config(
  { ignores: ["dist/**"] },
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaVersion: "latest", sourceType: "module", ecmaFeatures: { jsx: true } },
    },
    plugins: { "react-hooks": reactHooks },
    rules: { "no-undef": "error", ...reactHookRules },
  },
  // Migrated files: typescript-eslint with web/tsconfig.json, the same project `tsc -p web` checks.
  // The no-unsafe-* family stays off: batches migrate in parallel, so a .ts file still imports untyped .js neighbours.
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.recommended],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHookRules,
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/no-unnecessary-type-assertion": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/no-unused-vars": ["error", { ignoreRestSiblings: true, argsIgnorePattern: "^_" }],
      // src/ is a backend: web may only `import type` from its public type layer, never pull runtime in.
      "@typescript-eslint/no-restricted-imports": ["error", {
        patterns: [
          { group: ["**/src/**", "!**/src/gateway/wire/web-types.ts"], message: "web/ imports backend code only from src/gateway/wire/web-types.ts." },
          { group: ["**/src/gateway/wire/web-types.ts"], allowTypeImports: true, message: "web-types.ts holds types only: use `import type`." },
        ],
      }],
    },
  },
  {
    files: UI_TEXT_MIGRATED,
    rules: {
      "no-restricted-syntax": ["error",
        { selector: `Literal[value=/${CJK}/]`, message: CJK_MESSAGE },
        { selector: `TemplateElement[value.raw=/${CJK}/]`, message: CJK_MESSAGE },
        { selector: `JSXText[value=/${CJK}/]`, message: CJK_MESSAGE },
      ],
    },
  },
  { files: ["vite.config.js", "eslint.config.js"], languageOptions: { globals: globals.node } },
);
