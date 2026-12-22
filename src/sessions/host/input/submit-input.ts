import type { HostContext, SubmitMessageRequest, Submission } from "../host-types.ts";
import { nonEmpty } from "./non-empty.ts";
import { reject } from "./reject-request.ts";
import { admit } from "./admit-input.ts";

export function submit(ctx: HostContext, request: SubmitMessageRequest): Promise<Submission> {
  if (!request || !nonEmpty(request.requestId) || (typeof request.message !== "string" || !request.message.trim())) return Promise.resolve(reject(ctx, request?.requestId ?? "", "Input requires a requestId and text.", "input-invalid"));
  if (request.queue !== undefined && request.queue !== "steer" && request.queue !== "followUp") return Promise.resolve(reject(ctx, request.requestId, "Invalid queue mode.", "queue-mode-invalid"));
  if (request.internalNotification !== undefined && request.queue === "steer") return Promise.resolve(reject(ctx, request.requestId, "Internal notifications use followUp.", "notification-queue-invalid"));
  if (ctx.closing) return Promise.resolve(reject(ctx, request.requestId, "Session host is closed.", "session-closed"));
  if (ctx.active?.requestIds.has(request.requestId) || ctx.recent.some((item) => item.requestIds.includes(request.requestId))) return Promise.resolve(reject(ctx, request.requestId, "requestId was already submitted; do not replay.", "request-replayed"));
  return admit(ctx, request);
}
