import type { StoreContext } from "../store-context-types.ts";
import type { SendStatus } from "./message-types.ts";
import { postJson } from "../requests/post-json.ts";
import { isRecord } from "../../payloads/is-record.ts";

const STATUSES: readonly SendStatus[] = ["accepted", "handled", "refused", "unknown"];

/** The Gateway's record of a requestId; null when it answered with something else. */
export async function querySendStatus(ctx: StoreContext, sessionId: string, requestId: string, streamId: string | null): Promise<{ status: SendStatus; operationId?: string } | null> {
  const result = await postJson(`${ctx.apiRoot}/sessions/${encodeURIComponent(sessionId)}/send-status`, { requestId, streamId });
  if (!isRecord(result)) return null;
  if (result.status === "queued" && (result.code === "starting" || result.code === "compacting")) return { status: result.code };
  const status = STATUSES.find((candidate) => candidate === result.status);
  return status ? { status, operationId: typeof result.operationId === "string" ? result.operationId : undefined } : null;
}
