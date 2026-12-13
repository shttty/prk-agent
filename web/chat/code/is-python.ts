import type { HighlightQuery } from "./code-types.ts";

/** Explicit fence language wins over a filename. Keep BUILD and .bzl on their own fallback path. */
export function isPython(query: HighlightQuery | null | undefined): boolean {
  if (query?.name) return /^(?:py|python3?)$/i.test(query.name);
  return /\.py[iw]?$/i.test(query?.filename ?? "");
}
