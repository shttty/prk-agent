import { posix } from "node:path";
import { absolutePath } from "./absolute-path.ts";
import { validateHomePath } from "./validate-home-path.ts";

/** Expand a validated `~` / `~/...` path against a normalized target home; pass absolute paths through. */
export function expandHomePath(value: string, home: string): string {
  validateHomePath(value);
  if (value === "~") return absolutePath(home);
  if (!value.startsWith("~/")) return value;
  const resolvedHome = absolutePath(home);
  return value === "~/" ? resolvedHome : absolutePath(posix.join(resolvedHome, value.slice(2)));
}
