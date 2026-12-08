import type { ProviderAuthEntry } from "../../../src/gateway/wire/web-types.ts";

/** Providers whose name or ID contains every word of `query`, case-insensitive; all of them for an empty query. */
export function filterProviders(providers: readonly ProviderAuthEntry[], query: string): readonly ProviderAuthEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return providers;
  return providers.filter((entry) => {
    const text = `${entry.name} ${entry.id}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
