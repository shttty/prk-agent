import { tide } from "./tide-palette.ts";
import { oneLight } from "./one-light-palette.ts";
import { palette, type Scheme } from "./palette.ts";

export type ThemeMode = "light" | "dark";
export type ThemeDocument = {
  name: string;
  mode: ThemeMode;
  tokens: Record<string, string>;
};
export type ThemeEntry = ThemeDocument & { id: string; builtin: boolean };
export type ThemeWarning = { id: string; surface?: string; ratio: number };
export type ThemeLibrary = { themes: ThemeEntry[] };
export type ThemePreview = { theme: ThemeDocument; warnings: ThemeWarning[] };
export type ThemeImport = { theme: ThemeEntry; warnings: ThemeWarning[] };

type BuiltinScheme = { id: string; name: string; mode: ThemeMode; scheme: Scheme };
const nordLight: BuiltinScheme = { id: "builtin-nord-light", name: "Nord Light", mode: "light", scheme: palette.light };
const nord: BuiltinScheme = { id: "builtin-nord", name: "Nord", mode: "dark", scheme: palette.dark };

/** Read-only themes; Nord Light and Nord are their modes' defaults. */
export const builtinSchemes: BuiltinScheme[] = [
  nordLight, { id: "builtin-one-light", name: "One Light", mode: "light", scheme: oneLight }, nord,
  { id: "builtin-tide-light", name: "Tide Light", mode: "light", scheme: tide.light },
  { id: "builtin-tide-dark", name: "Tide Dark", mode: "dark", scheme: tide.dark },
];

const entryOf = ({ id, name, mode, scheme }: BuiltinScheme): ThemeEntry => ({
  id,
  builtin: true,
  name,
  mode,
  tokens: Object.fromEntries(Object.entries(scheme.tokens).filter(([key]) => !key.startsWith("shadow")).map(([key, value]) => [`--pi-${key}`, value])),
});

export const builtinThemes: ThemeEntry[] = builtinSchemes.map(entryOf);

export const defaultThemes: Record<ThemeMode, ThemeEntry> = { light: entryOf(nordLight), dark: entryOf(nord) };

export function resolvedTokens(theme: ThemeDocument): Record<string, string> {
  return { ...defaultThemes[theme.mode].tokens, ...theme.tokens };
}
