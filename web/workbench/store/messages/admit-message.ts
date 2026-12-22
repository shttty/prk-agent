import type { StoreContext } from "../store-context-types.ts";
import { t } from "../../../i18n/assemble-i18n.ts";
import type { LocalMessage } from "../store-types.ts";
import type { ResolvedSendOptions, SendQueue } from "./message-types.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { setNotice } from "../notices/set-notice.ts";
import { hostState } from "../selection/host-state.ts";
import { requestId } from "../requests/request-id.ts";
import { RequestError } from "../requests/request-error.ts";
import { activeOperation } from "../selection/active-operation.ts";
import { patchSession } from "../updates/patch-session.ts";
import { persistCurrentSession } from "../drafts/persist-current-session.ts";
import { sessionRequestCurrent } from "../selection/session-request-current.ts";
import { postJson } from "../requests/post-json.ts";
import { nativeActionResult } from "../native-actions/native-action-result.ts";
import { applyNativeActionResult } from "../native-actions/apply-native-action-result.ts";
import { safeText } from "../../payloads/safe-text.ts";
import { nativeCodeText } from "../../payloads/native-code-text.ts";
import { nativeRequestFailure } from "../native-actions/native-request-failure.ts";
import { patch } from "../updates/patch.ts";
import { mergeEntry } from "../updates/merge-entry.ts";
import { addActivity } from "../notices/add-activity.ts";
import { getJson } from "../requests/get-json.ts";
import { ingestSnapshot } from "../session-stream/ingest-snapshot.ts";
import { issueLabel } from "../../../instances/configuration-issue/issue-label.js";
import { confirmUnknownSends } from "./confirm-unknown-sends.ts";
import { watchSendProgress } from "../session-stream/watch-send-progress.ts";
import { markLocalSendFailed } from "./mark-local-send-failed.ts";
import { draftObjects } from "../drafts/draft-objects.ts";
import { projectMessage } from "../drafts/project-message.ts";

const COMPLETED_OR_RUNNING = ["completed", "running"];
const REJECTED_HEADLINES = { wake: "send.rejected.wake", runtime: "send.rejected.runtime", kernel: "send.rejected.kernel" } as const;

/** Post the message to the selected session and settle its local receipt; resolves true when the Gateway took it. */
export async function admitMessage(ctx: StoreContext, message: string, queue: SendQueue, sendOptions: ResolvedSendOptions, matches: () => boolean, capturedDraft: number, timeoutMs: number, retryOf?: string): Promise<boolean> {
  const name = ctx.state.selectedSessionId;
  if (!name) return false;
  const { attachments, references } = sendOptions;
  const mode = sendOptions.mode ?? "auto";
  const control = isControlInput(message, mode);
  // A comment prefix must not turn a slash command into an ordinary message.
  const { text: body, objects } = control ? { text: message, objects: draftObjects(sendOptions) } : projectMessage(message, sendOptions);
  const parts = objects.map((object) => {
    if ("id" in object) return { type: "browser-upload", source: "browser", path: object.path, offset: object.offset };
    const { note, ...part } = object;
    return part;
  });
  if (body.length > 262144) {
    setNotice(ctx, t("send.tooLong"), "error");
    return false;
  }
  // Closed sessions resume on send.
  if (hostState(ctx) === "closing") {
    setNotice(ctx, t("send.sessionEnded"), "warning");
    return false;
  }
  const id = requestId();
  const busy = Boolean(activeOperation(ctx)) || ["running", "cancel_requested"].includes(hostState(ctx));
  if (parts.length > 32) {
    setNotice(ctx, t("send.tooManyObjects"), "error");
    return false;
  }
  const payload = { requestId: id, message: body, mode, ...(parts.length ? { references: parts } : {}), ...(busy ? { queue: queue === "followUp" ? "followUp" : "steer" } : {}) };
  // The stream this send went out on tells the Gateway whether its record can settle an unknown result.
  // Receipts retain the editable draft; retries and retrieval start with the same uncombined text.
  const local: LocalMessage = { status: "sending", text: message, streamId: ctx.state.session.streamId, ...(control ? {} : { optimistic: { sentAt: Date.now(), attachments, references, mode } }) };
  const localMessages = new Map(ctx.state.session.localMessages);
  if (retryOf) localMessages.delete(retryOf);
  localMessages.set(id, local);
  // Ordinary text moves into the transcript at once. Commands keep their editable input until handled.
  const clearedDraft = () => retryOf ? {} : {
    ...(ctx.draftRevision === capturedDraft && ctx.state.draft === message ? { draft: "" } : {}),
    ...(ctx.state.attachments === attachments ? { attachments: [] } : {}),
    ...(ctx.state.references === references ? { references: [] } : {}),
  };
  patch(ctx, {
    ...(local.optimistic ? clearedDraft() : {}),
    session: { ...ctx.state.session, localMessages, transcriptRevision: ctx.state.session.transcriptRevision + 1 },
  });
  persistCurrentSession(ctx);
  const isCurrent = sessionRequestCurrent(ctx);
  const settleWatch = watchSendProgress(ctx);
  try {
    const result = await postJson(`${ctx.apiRoot}/sessions/${encodeURIComponent(name)}/send`, payload, timeoutMs);
    if (nativeActionResult(result)) {
      settleWatch(false);
      if (!matches() || !isCurrent()) return COMPLETED_OR_RUNNING.includes(result.status);
      const feedback = await applyNativeActionResult(ctx, result, { requestId: id, action: "command" }, { preserveDraft: ctx.draftRevision !== capturedDraft });
      if (!matches() || !isCurrent()) return COMPLETED_OR_RUNNING.includes(feedback.status);
      const localMessages = new Map([...ctx.state.session.localMessages].filter(([key]) => key !== id));
      const done = feedback.status === "completed";
      const treeEditsDraft = feedback.action === "tree" && isRecord(feedback.data) && typeof feedback.data.editorText === "string";
      patch(ctx, {
        ...(done && ctx.draftRevision === capturedDraft && ctx.state.draft === message && !treeEditsDraft ? { draft: "" } : {}),
        ...(done && ctx.state.attachments === attachments ? { attachments: [] } : {}),
        ...(done && ctx.state.references === references ? { references: [] } : {}),
        session: { ...ctx.state.session, localMessages, transcriptRevision: ctx.state.session.transcriptRevision + 1 },
      });
      persistCurrentSession(ctx);
      if (!COMPLETED_OR_RUNNING.includes(feedback.status)) setNotice(ctx, nativeCodeText(feedback.code, feedback.params) || t("send.nativeStatus", { status: feedback.status }), feedback.status === "cancelled" ? "warning" : "error");
      return COMPLETED_OR_RUNNING.includes(feedback.status);
    }
    const reply: Record<string, unknown> = isRecord(result) ? result : {};
    if (reply.accepted === true && reply.queued === true && (reply.code === "starting" || reply.code === "compacting")) {
      settleWatch(true);
      const current = matches() && ctx.state.session.localMessages.get(id);
      // The stream can already have admitted or rejected this request before its queue receipt arrived.
      if (current && current.status === "sending") {
        const localMessages = mergeEntry(ctx.state.session.localMessages, id, { status: reply.code });
        patch(ctx, { ...(local.optimistic ? {} : clearedDraft()), session: { ...ctx.state.session, localMessages, transcriptRevision: ctx.state.session.transcriptRevision + 1 } });
        persistCurrentSession(ctx);
      }
      return true;
    }
    const operationId = reply.accepted === true && typeof reply.operationId === "string" ? reply.operationId : null;
    if (!matches()) { settleWatch(false); return operationId !== null; }
    if (operationId) {
      settleWatch(true);
      const current = ctx.state.session.localMessages.get(id);
      const draftChanges = local.optimistic ? null : clearedDraft();
      if (current) {
        // Wake may rotate the stream before the reply; only the new stream's events own operation state.
        const operations = isCurrent() ? mergeEntry(ctx.state.session.operations, operationId, { accepted: true }) : ctx.state.session.operations;
        patch(ctx, { ...draftChanges, session: { ...ctx.state.session, localMessages: new Map(ctx.state.session.localMessages).set(id, { ...current, status: "accepted", operationId }), operations, ...(ctx.state.session.banner?.kind === "send-rejected" ? { banner: null } : {}), transcriptRevision: ctx.state.session.transcriptRevision + 1 } });
      } else if (draftChanges) patch(ctx, draftChanges);
      if (current || draftChanges) persistCurrentSession(ctx);
      addActivity(ctx, { title: t("send.activity.accepted"), time: new Date().toISOString(), meta: "", tone: "notice" });
      return true;
    }
    settleWatch(false);
    // The composer offers plain send for an unknown command from the catalog and the input; nothing else is shown.
    if (reply.plainSendAvailable === true) {
      patchSession(ctx, { localMessages: withoutSend(ctx, id), transcriptRevision: ctx.state.session.transcriptRevision + 1 });
      persistCurrentSession(ctx);
      return false;
    }
    if (reply.accepted !== false) throw new Error(t("send.unacknowledged"));
    const reason = nativeCodeText(reply.code, reply.params) || t("send.failure.failed");
    markLocalSendFailed(ctx, id, reason);
    addActivity(ctx, { title: t("send.activity.refused"), time: new Date().toISOString(), meta: reason, tone: "error" });
    if (!local.optimistic) setNotice(ctx, reason, "error");
    persistCurrentSession(ctx);
    return false;
  } catch (error) {
    settleWatch(false);
    if (!matches()) return false;
    // The stream can accept and even finish this request before the HTTP response arrives.
    const current = ctx.state.session.localMessages.get(id);
    if (current?.status === "accepted" || ctx.state.session.snapshot?.recentOperations?.some(({ requestIds }) => requestIds.includes(id))) {
      if (!local.optimistic) patch(ctx, clearedDraft());
      persistCurrentSession(ctx);
      return true;
    }
    if (error instanceof RequestError && error.details?.submitted === false) {
      const issue = isRecord(error.details.configurationIssue) ? { code: safeText(error.details.configurationIssue.code) } : null;
      const reason = issue ? t("send.completeSettings", { issue: issueLabel(issue) }) : requestFailureText(error);
      const stage = error.details.stage === "wake" || error.details.stage === "runtime" ? error.details.stage : "kernel";
      const headline = error.code === "DEPLOYMENT_FAILED" ? t("send.rejected.deployment") : t(REJECTED_HEADLINES[stage]);
      markLocalSendFailed(ctx, id, reason || headline);
      if (!local.optimistic) setNotice(ctx, reason || headline, "error");
      // A failed start leaves the session unavailable; show that state instead of the stale one.
      if (stage !== "wake") void getJson(`${ctx.apiRoot}/sessions/${encodeURIComponent(name)}`).then((value) => { if (matches() && isCurrent()) ingestSnapshot(ctx, value); }, () => {});
      addActivity(ctx, { title: headline, time: new Date().toISOString(), meta: reason, tone: "error" });
      persistCurrentSession(ctx);
      return false;
    }
    if (current?.status === "failed" || (error instanceof RequestError && error.status >= 400 && error.status < 500 && error.status !== 408)) {
      const reason = current?.error || requestFailureText(error) || t("send.failure.failed");
      markLocalSendFailed(ctx, id, reason);
      if (!local.optimistic) setNotice(ctx, reason, "error");
      persistCurrentSession(ctx);
      return false;
    }
    const reason = error instanceof RequestError && (error.code === "TIMEOUT" || error.status === 408 || error.status === 504) ? t("send.failure.timedOut") : t("send.failure.disconnected");
    const unconfirmable = local.streamId === null ? true : undefined;
    patchSession(ctx, {
      localMessages: new Map(ctx.state.session.localMessages).set(id, { ...local, status: "unknown", error: reason, unconfirmable }),
      transcriptRevision: ctx.state.session.transcriptRevision + 1,
    });
    if (!local.optimistic) setNotice(ctx, reason, "warning");
    addActivity(ctx, { title: t("send.activity.unknown"), time: new Date().toISOString(), meta: reason, tone: "error" });
    persistCurrentSession(ctx);
    confirmUnknownSends(ctx);
    return false;
  }
}

/** Control input (`/name`) runs as a command, not a message, so the transcript gets no copy of it. Matches the Gateway's parseSlash. */
function isControlInput(message: string, mode: "plain" | "auto") {
  return mode === "auto" && message.trimStart().startsWith("/");
}

/** What the Gateway named in `details.reason`, as Web text; "" when it named nothing. */
function requestFailureText(error: unknown) {
  const { code, params } = nativeRequestFailure(error);
  return nativeCodeText(code, params);
}

function withoutSend(ctx: StoreContext, id: string) {
  return new Map([...ctx.state.session.localMessages].filter(([key]) => key !== id));
}
