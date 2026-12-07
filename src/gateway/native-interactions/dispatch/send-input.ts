import type { HostContext } from "../../host/host-state.ts";
import type { ExtendedSendRequest } from "../../wire/wire-types.ts";
import { object } from "../../wire/is-record.ts";
import { onUserDirectSend } from "../../session-subscriptions/on-user-direct-send.ts";
import { trackSend } from "../send-records/track-send.ts";

export async function nativeSend(ctx: HostContext, sessionId: string, request: ExtendedSendRequest): Promise<unknown> {
  const result = await trackSend(ctx.native.sendRecords, sessionId, request.requestId, () => ctx.native.nativeInteractions.send(ctx.methods.nativeTarget(sessionId), request, async (deliver) => {
    await ctx.methods.ensureRuntime(sessionId);
    return ctx.methods.admitInput(sessionId, () => deliver(ctx.methods.nativeTarget(sessionId)));
  }));
  if (object(result) && result.accepted === true && typeof result.operationId === "string") onUserDirectSend(ctx, sessionId);
  return result;
}
