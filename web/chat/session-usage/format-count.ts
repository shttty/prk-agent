import { activeLanguage } from "../../i18n/language-preference.ts";
// A missing number renders as "—": nothing in session usage is estimated.
export const formatCount = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value.toLocaleString(activeLanguage) : "—");
