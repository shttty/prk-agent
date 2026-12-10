import type { ManagedSessionSnapshot } from "../collection-types.ts";
import type { CollectionContext } from "../collection-state.ts";
import { recordSnapshot } from "./format-record-snapshot.ts";

export function snapshotOf(ctx: CollectionContext, sessionId: string): ManagedSessionSnapshot | undefined {
  const record = ctx.records.get(sessionId);
  return record && recordSnapshot(record);
}
