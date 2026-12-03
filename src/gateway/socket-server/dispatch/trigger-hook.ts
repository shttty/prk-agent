import { randomUUID } from "node:crypto";
import type { GatewaySessionHost } from "../../host/host-types.ts";
import type { TriggerRequest } from "../../wire/wire-types.ts";

export async function triggerHook(host: GatewaySessionHost, request: TriggerRequest) {
  const submission = await host.session(request.sessionId).submit({
    requestId: randomUUID(),
    message: request.message,
    queue: "followUp",
    internalNotification: { source: request.source, event: request.event },
  }, request.wake === true);
  if (!submission.accepted) return submission;
  const { completion: _, ...accepted } = submission;
  return accepted;
}
