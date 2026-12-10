import type { HostContext } from "../host/host-state.ts";
import { createAgentMessaging } from "../../sessions/peer-messaging/assemble-peer-messaging.ts";

export function openPeerMessages(ctx: HostContext): void {
  ctx.peerMessages.messaging = createAgentMessaging({
    // Only reachable sessions: a sleeping session wakes on delivery.
    list: () => ctx.methods.managed(undefined, "routing").filter(({ state }) => state !== "closed" && state !== "closing" && state !== "unavailable")
      .map(({ sessionId, label, state, derivation, projectId }) => ({
        sessionId, label, state,
        owner: derivation?.owner ?? null,
        ...(derivation ? { createdBy: derivation.createdBy } : {}),
        ...(derivation?.pendingOwner ? { pendingOwner: derivation.pendingOwner } : {}),
        ...(derivation ? { derivation } : {}),
        ...(projectId === undefined ? {} : { projectId }),
        main: ctx.methods.isMainSession(sessionId),
      })),
    isStrictSuperior(actor, target) {
      const from = ctx.host.history.get(actor);
      const to = ctx.host.history.get(target);
      return !!from && !from.archived && !!to && !to.archived && ctx.methods.isStrictSuperiorSession(actor, target);
    },
    canControl(actor, target) {
      const peers = ctx.methods.managed(undefined, "routing");
      const from = peers.find(({ sessionId }) => sessionId === actor);
      const to = peers.find(({ sessionId }) => sessionId === target);
      return !!from && !!to && ctx.methods.canControlSession(from.sessionId, to.sessionId);
    },
    async deliver(id, message, delivery) {
      if (ctx.lifecycle.closing) throw new Error("Gateway is shutting down; message was not accepted.");
      const target = ctx.methods.managed(undefined, "routing").find(({ sessionId }) => sessionId === id);
      if (!target) throw new Error("Recipient session is no longer reachable; message was not accepted.");
      return ctx.methods.sessionHost(target.sessionId).receivePeer(message, delivery);
    },
  }, ctx.host.config.session);
}
