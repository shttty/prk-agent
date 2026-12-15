import { i18n } from "./assemble-i18n.ts";
import { activeLanguage } from "./language-preference.ts";

export async function loadPageLanguage() {
  if (activeLanguage === "en") {
    const { default: resources } = await import("./locales/en/en-resources.ts");
    i18n.addResourceBundle(activeLanguage, "translation", resources);
    await i18n.changeLanguage(activeLanguage);
  }
  document.documentElement.lang = activeLanguage;
}
