import type { ManagedSessionSnapshot } from "../collection-types.ts";
import type { CollectionContext } from "../collection-state.ts";
import { recordSnapshot } from "./format-record-snapshot.ts";

export function snapshot(ctx: CollectionContext): readonly ManagedSessionSnapshot[] {
  return Object.freeze([...ctx.records.values()].map(recordSnapshot));
}
