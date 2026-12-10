import type { SessionManager } from "@earendil-works/pi-coding-agent";

type Reused = { readonly stamp: string; readonly key: unknown; readonly failed: boolean; readonly result: unknown };

const projections = new WeakMap<SessionManager, Map<string, Reused>>();

/**
 * Reuse one projection of a manager's history until the history or the caller's key changes.
 * Pi's SessionManager is append-only: appends change the entry count and branch() moves the
 * leaf, so (count, leaf) identifies the projected state. Failures are reused the same way.
 */
export function reuseProjection<T>(manager: SessionManager, slot: string, key: unknown, project: () => T): T {
  const stamp = `${manager.getEntryCount()}\0${manager.getLeafId() ?? ""}`;
  let slots = projections.get(manager);
  if (!slots) projections.set(manager, slots = new Map());
  const reused = slots.get(slot);
  if (reused?.stamp === stamp && reused.key === key) {
    if (reused.failed) throw reused.result;
    return reused.result as T;
  }
  try {
    const result = project();
    slots.set(slot, { stamp, key, failed: false, result });
    return result;
  } catch (error) {
    slots.set(slot, { stamp, key, failed: true, result: error });
    throw error;
  }
}
