import i18next from "i18next";
import zhCN from "./locales/zh-CN/zh-cn-resources.ts";

// Resources are bundled, so init finishes synchronously and plain TS (stores, notices) can call t() at once.
// React escapes rendered text itself; values are never re-parsed for nesting (skipOnVariables is the default).
void i18next.init({
  lng: "zh-CN",
  fallbackLng: false,
  resources: { "zh-CN": { translation: zhCN } },
  initAsync: false,
  interpolation: { escapeValue: false },
});

export const i18n = i18next;
export const t = i18next.t;
