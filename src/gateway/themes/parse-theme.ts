import Color from "colorjs.io";
import { defaultThemes, type ThemeDocument } from "../../../shared/themes.ts";
import { object } from "../wire/is-record.ts";
import { WireError } from "../wire/create-error.ts";

export function parseTheme(value: unknown): ThemeDocument {
  if (!object(value)) throw new WireError("INVALID_REQUEST", "Theme must be a JSON object.", { reason: "theme-not-object" });
  for (const key of Object.keys(value)) if (!["name", "mode", "tokens"].includes(key)) throw new WireError("INVALID_REQUEST", `Unknown theme field: ${key}`, { reason: "theme-unknown-field", field: key });
  if (typeof value.name !== "string" || !value.name.trim()) throw new WireError("INVALID_REQUEST", "Enter a theme name.", { reason: "theme-name-required" });
  if (value.mode !== "light" && value.mode !== "dark") throw new WireError("INVALID_REQUEST", "Theme mode must be light or dark.", { reason: "theme-mode-invalid" });
  if (!object(value.tokens)) throw new WireError("INVALID_REQUEST", "Theme tokens must be a color object.", { reason: "theme-tokens-invalid" });
  const tokens: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value.tokens)) {
    if (!Object.hasOwn(defaultThemes.light.tokens, key)) throw new WireError("INVALID_REQUEST", `Unknown theme token: ${key}`, { reason: "theme-unknown-token", key });
    try {
      if (typeof raw !== "string") throw new Error();
      const color = new Color(raw);
      if (![...color.to("srgb").coords, color.alpha].every((part) => typeof part === "number" && Number.isFinite(part))) throw new Error();
      tokens[key] = raw;
    } catch { throw new WireError("INVALID_REQUEST", `Use a standalone CSS color for ${key}.`, { reason: "theme-color-invalid", key }); }
  }
  return { name: value.name.trim(), mode: value.mode, tokens };
}
