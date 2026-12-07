import { absolutePath } from "./absolute-path.ts";

/** Validate a normalized absolute POSIX path or a `~` / `~/...` path whose tail is normalized. */
export function validateHomePath(value: string): string {
  if (value === "~") return value;
  if (value.startsWith("~/")) {
    absolutePath(`/${value.slice(2)}`);
    return value;
  }
  return absolutePath(value);
}
