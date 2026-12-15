import type zhCN from "./locales/zh-CN/zh-cn-resources.ts";

// zh-CN is the reference locale: t() accepts exactly its keys and requires each text's {{variables}}.
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof zhCN };
  }
}
