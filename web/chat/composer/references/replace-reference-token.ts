import { referenceToken } from "./reference-token.ts";
/** Replace the trailing `@token` with `replacement` (e.g. `@dir/` keeps browsing, `@file ` ends the token). */
export function replaceReferenceToken(value: string, replacement: string): string {
  const token = referenceToken(value);
  return token ? value.slice(0, token.start) + replacement : value;
}
