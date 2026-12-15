import type { HostContext } from "../host/host-state.ts";
import type { SessionListRequest, SessionListRow, SessionObservation } from "../../plugins/sessions/session-types.ts";
import { DEFAULT_RECENT_ROWS } from "../../plugins/sessions/session-list-constants.ts";
import { readDerivedSession } from "../../sessions/derivation/read-derived-session.ts";
import { requireInspectableSession } from "./require-inspectable-session.ts";
import { readSessionRecent } from "./read-session-recent.ts";

export async function listSessions(ctx: HostContext, actor: string, request: SessionListRequest = {}): Promise<readonly SessionListRow[] | SessionObservation> {
  const acting = ctx.methods.storedSession(actor);
  if (request.sessionId === undefined) {
    return ctx.peerMessages.messaging.list().map((peer) => ({
      sessionId: peer.sessionId,
      ...(peer.label ? { sessionName: peer.label } : {}),
      state: peer.state,
      parentSessionId: peer.owner ?? null,
      ...(peer.pendingOwner === undefined ? {} : { pendingParentSessionId: peer.pendingOwner }),
      ...(peer.sessionId === acting.sessionId ? { self: true as const } : {}),
      ...(peer.main ? { main: true as const } : {}),
      ...subscription(peer.sessionId),
    }));
  }
  const { selected, runtime, manager } = requireInspectableSession(ctx, acting.sessionId, request.sessionId);
  const derived = readDerivedSession(manager, ctx.derivation.derivationSchemas);
  const snapshot = runtime?.host.getSnapshot(false);
  const { blocked, asking, stopped, retryPending, background, kernel } = snapshot ?? {};
  const streaming = runtime?.session.state.streamingMessage;
  return {
    sessionId: selected.sessionId,
    ...(selected.label ? { sessionName: selected.label } : {}),
    state: snapshot?.state ?? ctx.methods.archivedStream(selected).state,
    parentSessionId: derived?.owner ?? null,
    attention: { blocked: !!blocked, asking: !!asking, stopped: !!stopped, retryPending: !!retryPending, background: !!background },
    ...(kernel ? { kernel: { state: kernel.state, ...(kernel.kernelId === undefined ? {} : { kernelId: kernel.kernelId }) } } : {}),
    ...(ctx.methods.isMainSession(selected.sessionId) ? { main: true as const } : {}),
    ...(derived?.phase === undefined ? {} : { phase: derived.phase }),
    ...(derived?.role === undefined ? {} : { role: derived.role }),
    ...(derived?.result === undefined ? {} : { result: derived.result }),
    ...subscription(selected.sessionId),
    ...readSessionRecent(manager.getBranch(), request.limit ?? DEFAULT_RECENT_ROWS, request.beforeEntryId, streaming, runtime?.session.state.pendingToolCalls),
  };

  function subscription(target: string) {
    return ctx.methods.hasSessionSubscription(acting.sessionId, target) ? { subscribed: true as const } : {};
  }
}
