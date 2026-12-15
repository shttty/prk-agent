import Color from "colorjs.io";
import { resolvedTokens, type ThemeDocument } from "../../../shared/themes.ts";
import { over } from "./contrast/over.ts";
import { c as readColor } from "./contrast/read-color.ts";
import { mix } from "./contrast/mix.ts";
import { tint as tintColor } from "./contrast/tint.ts";

export type ThemeContrastId = "body" | "secondary" | "line-number" | "comment" | `diff-${"add" | "del"}${"" | "-number" | "-syntax"}`;
export function themeWarnings(theme: ThemeDocument) {
  const tokens = resolvedTokens(theme);
  const c = readColor.bind(undefined, tokens);
  const bg = over(c("bg"), new Color(theme.mode === "light" ? "white" : "black"));
  const code = over(c("code-bg"), bg);
  const dim = mix(c("muted"), c("faint"), 0.3);
  const tint = tintColor.bind(undefined, code, c);
  const gutter = tint("code-ink", 0.06);
  const pairs: [ThemeContrastId | `body-${string}` | `secondary-${string}`, Color, Color, string?][] = [
    ["body", c("ink"), bg],
    ["secondary", c("muted"), bg],
    ["line-number", dim, gutter],
    ["comment", c("syn-comment"), code],
  ];
  for (const key of ["surface", "sidebar", "tree", "surface-2", "overlay-solid"]) {
    pairs.push([`body-${key}`, c("ink"), over(c(key), bg), key], [`secondary-${key}`, c("muted"), over(c(key), bg), key]);
  }
  for (const [kind, key, syntax, share] of [["add", "ok", "syn-inserted", theme.mode === "light" ? 0.18 : 0.08], ["del", "danger", "syn-deleted", theme.mode === "light" ? 0.12 : 0.08]] as const) {
    const background = tint(key, share);
    pairs.push([`diff-${kind}`, c("code-ink"), background], [`diff-${kind}-number`, c(key), tint(key, share, gutter)], [`diff-${kind}-syntax`, c(syntax), background]);
  }
  return pairs.map(([id, fg, background, surface]) => ({ id, surface, ratio: Color.contrastWCAG21(over(fg, background), background) })).filter(({ ratio }) => ratio < 4.5);
}
