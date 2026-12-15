import type { PeerRosterRow } from "../../plugins/sessions/session-types.ts";
import type { HostContext } from "../host/host-state.ts";

export function readPeerRoster(ctx: HostContext, sessionId: string): PeerRosterRow[] | undefined {
  if (ctx.methods.isMainSession(sessionId)) return;
  // Messaging's list omits unreachable sessions; the roster includes unarchived peers in any state.
  const sessions = ctx.methods.managed(undefined, "routing");
  const self = sessions.find((session) => session.sessionId === sessionId);
  if (!self) return;
  const owner = self.derivation?.owner;
  if (!owner && self.projectId === undefined) return;
  return sessions.flatMap((peer) => {
    if (peer.sessionId === sessionId || peer.main) return [];
    const peerOwner = peer.derivation?.owner;
    if (owner ? peerOwner !== owner : peerOwner || peer.projectId !== self.projectId) return [];
    const role = peerOwner ? peer.derivation?.role : undefined;
    return [{ sessionId: peer.sessionId, ...(peer.label ? { label: peer.label } : {}), state: peer.state, ...(role === undefined ? {} : { role }) }];
  });
}
