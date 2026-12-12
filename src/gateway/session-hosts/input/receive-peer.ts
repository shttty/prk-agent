import type { PeerDelivery } from "../../../../shared/session-messages/message-types.ts";
import type { IncomingPeer, PeerReceipt } from "../../../sessions/host/host-types.ts";
import { requireSource } from "../binding/require-active-source.ts";
import type { HostBindingContext } from "../host-binding-state.ts";

export function receivePeer(ctx: HostBindingContext, message: IncomingPeer, delivery?: PeerDelivery): Promise<PeerReceipt> {
  return ctx.parent.methods.admitInput(ctx.sessionId, () => requireSource(ctx).receivePeer(message, delivery));
}
