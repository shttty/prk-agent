export const languageKey = "prk-language";

function readPreference() {
  if (typeof window === "undefined") return "zh-CN";
  try {
    const saved = window.localStorage.getItem(languageKey);
    if (saved === "zh-CN" || saved === "en") return saved;
  } catch (error) {
    console.warn("Cannot read language preference", error);
  }
  return "auto";
}

// Formatters are constructed during module evaluation, before the translation chunk loads.
export const languagePreference = readPreference();
export const activeLanguage = languagePreference === "auto"
  ? (navigator.languages.some(language => /^zh/i.test(language)) ? "zh-CN" : "en")
  : languagePreference;
