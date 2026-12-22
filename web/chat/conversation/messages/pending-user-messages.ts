import { makeTextMessage } from "./make-text-message.ts";
import { attachmentView } from "./attachment-view.ts";
import { operationPromptRecorded } from "./operation-prompt-recorded.ts";
import { projectMessage } from "../../../workbench/store/drafts/project-message.ts";
import type { LocalMessage } from "../../../workbench/store/store-types.ts";
import type { StoredAttachment, StoredReference } from "../../../workbench/session-storage/session-storage-types.ts";
import type { ConversationSnapshot, TranscriptMessage } from "../conversation-types.ts";

/**
 * The user's own ordinary sends the SDK has not recorded yet, shown at the end of the transcript from the click on.
 * Settled by request identity, never by text (the Gateway may rewrite the text): once the Gateway names the send's
 * operation, a queued send belongs to the SDK queue (PendingQueue), and the send that opened the operation gives way
 * when that operation's opening prompt is in the history.
 */
export function pendingUserMessages(localMessages: ReadonlyMap<string, LocalMessage>, snapshot: ConversationSnapshot | null | undefined): TranscriptMessage[] {
  const output: TranscriptMessage[] = [];
  for (const [requestId, local] of localMessages) {
    if (!local.optimistic || !awaitingRecord(requestId, local, snapshot)) continue;
    const { sentAt } = local.optimistic;
    const { text, objects } = projectMessage(local.text, local.optimistic);
    const references = objects.filter((item): item is StoredReference => !("id" in item));
    const attachments = objects.filter((item): item is StoredAttachment => "id" in item);
    const views = attachments.flatMap(({ path, offset }) => path === undefined ? [] : [{ ...attachmentView(path), offset }]);
    output.push(makeTextMessage(text, `pending-${requestId}`, new Date(sentAt), "user", {
      pending: true, requestId, attachments: views, references, copyText: text || views.map(({ path }) => path).join("\n"),
      sendState: local.status === "accepted" ? undefined : local.status, sendError: local.error, sendUnconfirmable: local.unconfirmable,
    }));
  }
  return output;
}

function awaitingRecord(requestId: string, local: LocalMessage, snapshot: ConversationSnapshot | null | undefined) {
  if (local.status !== "accepted") return true;
  const operation = snapshot?.operation;
  // An acceptance can arrive before its snapshot; snapshot ingestion, not this projection, retires stale receipts.
  if (!operation || operation.operationId !== local.operationId) return true;
  return operation.requestIds[0] === requestId && !operationPromptRecorded(snapshot);
}
