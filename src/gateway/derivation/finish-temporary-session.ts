import type { HostContext } from "../host/host-state.ts";

/** Receipt delivery schedules archival after the current SDK run and host operation settle. */
export function finishTemporarySession(ctx: HostContext, sessionId: string): void {
  const host = ctx.methods.sessionHost(sessionId);
  const operation = host.getSnapshot(false).operation;
  const archive = () => {
    const changing = ctx.derivation.derivation.isChanging(sessionId);
    if (changing || !ctx.host.history.listAll().some((entry) => entry.sessionId === sessionId)) {
      console.warn(`[${new Date().toISOString()}] Temporary session ${sessionId} archive skipped: ${changing ? "lifecycle change in progress" : "session no longer listed"}.`);
      return;
    }
    void ctx.derivation.derivation.destroySession(sessionId).catch((error) => {
      console.error(`[${new Date().toISOString()}] Delivered temporary session ${sessionId} could not be archived.`, error);
    });
  };
  if (!operation) { archive(); return; }
  const subscription = host.subscribe((event) => {
    if (event.type !== "operation_completed" || event.operationId !== operation.operationId) return;
    subscription.unsubscribe();
    archive();
  });
}
