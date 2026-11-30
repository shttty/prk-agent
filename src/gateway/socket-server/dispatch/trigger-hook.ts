import { randomUUID } from "node:crypto";
import type { GatewaySessionHost } from "../../host/host-types.ts";
import { WireError } from "../../wire/create-error.ts";
import type { TriggerRequest } from "../../wire/wire-types.ts";

export async function triggerHook(host: GatewaySessionHost, request: TriggerRequest) {
  const sessionId = request.sessionId ?? host.sessionControl().rootSessionId;
  if (!sessionId) throw new WireError("NOT_FOUND", "No root session is set.", { submitted: false });
  const submission = await host.session(sessionId).submit({
    requestId: randomUUID(),
    message: request.message,
    queue: "followUp",
    internalNotification: { source: request.source, event: request.event },
  }, request.wake === true);
  if (!submission.accepted) return submission;
  const { completion: _, ...accepted } = submission;
  return accepted;
}
