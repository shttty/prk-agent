import type { StoredReference } from "./composer-types.ts";

/** Number only the quotes in this draft. Nothing is added to the submitted TaskParts. */
export function quoteNumbers<T extends StoredReference>(references: readonly T[], offset = 0) {
  return references.filter((reference) => reference.text !== undefined).map((reference, index) => ({ reference, number: offset + index + 1 }));
}
