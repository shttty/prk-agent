import type { ManagedSessionSnapshot, SessionRecord } from "../collection-types.ts";

/** In-memory state of one record; capability freshness is read from its runtime on demand. */
export function recordSnapshot(record: SessionRecord): ManagedSessionSnapshot {
  return Object.freeze({
    sessionId: record.sessionId,
    cwd: record.cwd,
    target: record.target.id,
    label: record.sessionManager.getSessionName() ?? record.sessionId,
    state: record.state,
    ...record.session?.host.attention,
    ...(record.state === "running" && record.session?.host.operationKind === "compact" ? { compacting: true } : {}),
    ...(record.session?.host.startedAt === undefined ? {} : { startedAt: record.session.host.startedAt }),
    ...(record.session?.kernel ? { kernel: record.session.kernel.getSnapshot() } : {}),
  }) as ManagedSessionSnapshot;
}
