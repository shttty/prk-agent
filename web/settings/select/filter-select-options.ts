import type { ComboboxItem, ComboboxParsedItem } from "@mantine/core";
import type { SettingsSelectOption } from "./select-types.ts";

/** Filter flat Combobox options by label, description and extra search keywords (case-insensitive). */
export function filterSelectOptions(
  options: readonly ComboboxParsedItem[],
  search: string,
  metaByEncoded: ReadonlyMap<string, SettingsSelectOption>,
): ComboboxParsedItem[] {
  const tokens = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [...options];
  const matches = (item: ComboboxItem) => {
    const meta = metaByEncoded.get(item.value);
    const haystack = [item.label, meta?.value ?? "", meta?.description ?? "", meta?.keywords ?? ""].join(" ").toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  };
  return options.filter((entry) => ("group" in entry ? entry.items.some(matches) : matches(entry)));
}
