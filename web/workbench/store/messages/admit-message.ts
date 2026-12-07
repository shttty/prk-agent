import type { StoreContext } from "../store-context-types.ts";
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
import { patch } from "../updates/patch.ts";
import { mergeEntry } from "../updates/merge-entry.ts";
import { addActivity } from "../notices/add-activity.ts";
import { getJson } from "../requests/get-json.ts";
import { ingestSnapshot } from "../session-stream/ingest-snapshot.ts";
import { issueLabel } from "../../../instances/configuration-issue/issue-label.js";
import { confirmUnknownSends } from "./confirm-unknown-sends.ts";
import { watchSendProgress } from "../session-stream/watch-send-progress.ts";
import { markLocalSendFailed } from "./mark-local-send-failed.ts";
import { formatAttachmentReferences } from "../../../../shared/attachment-references/format-attachment-references.ts";

const COMPLETED_OR_RUNNING = ["completed", "running"];
const REJECTED_HEADLINES = { wake: "会话唤醒失败，消息未发送。", runtime: "无法启动会话，消息未发送。", kernel: "无法恢复执行环境，消息未发送。" };

/** Post the message to the selected session and settle its local receipt; resolves true when the Gateway took it. */
export async function admitMessage(ctx: StoreContext, message: string, queue: SendQueue, sendOptions: ResolvedSendOptions, matches: () => boolean, capturedDraft: number, timeoutMs: number, retryOf?: string): Promise<boolean> {
  const name = ctx.state.selectedSessionId;
  if (!name) return false;
  const { attachments, references } = sendOptions;
  // Attachments travel as path lines of the message; the model reads the files on the target when it needs them.
  const body = formatAttachmentReferences(message, attachments.flatMap(({ path }) => path === undefined ? [] : [path]));
  if (body.length > 262144) {
    setNotice(ctx, "超过单次发送上限，请分开发送。", "error");
    return false;
  }
  // Closed sessions resume on send.
  if (hostState(ctx) === "closing") {
    setNotice(ctx, "会话已结束，不能发送。", "warning");
    return false;
  }
  const id = requestId();
  const busy = Boolean(activeOperation(ctx)) || ["running", "cancel_requested"].includes(hostState(ctx));
  if (references.length > 32) {
    setNotice(ctx, "引用最多 32 个。", "error");
    return false;
  }
  const mode = sendOptions.mode === "plain" ? "plain" : "auto";
  const payload = { requestId: id, message: body, mode, ...(references.length ? { references } : {}), ...(busy ? { queue: queue === "followUp" ? "followUp" : "steer" } : {}) };
  // The stream this send went out on tells the Gateway whether its record can settle an unknown result.
  const local: LocalMessage = { status: "sending", text: message, streamId: ctx.state.session.streamId, ...(isControlInput(message, mode) ? {} : { optimistic: { sentAt: Date.now(), attachments, references, mode } }) };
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
      if (!COMPLETED_OR_RUNNING.includes(feedback.status)) setNotice(ctx, feedback.message || `原生命令返回状态：${feedback.status}。`, feedback.status === "cancelled" ? "warning" : "error");
      return COMPLETED_OR_RUNNING.includes(feedback.status);
    }
    const reply: Record<string, unknown> = isRecord(result) ? result : {};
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
      addActivity(ctx, { title: "请求已接受 · 等待终态", time: new Date().toISOString(), meta: `${operationId} · ${id}`, tone: "notice" });
      return true;
    }
    settleWatch(false);
    if (reply.plainSendAvailable === true) {
      patchSession(ctx, { localMessages: withoutSend(ctx, id), banner: { text: safeText(reply.error) || "未知命令；可作为普通文本发送。", tone: "warning", kind: "send-rejected", plainSendAvailable: true }, transcriptRevision: ctx.state.session.transcriptRevision + 1 });
      persistCurrentSession(ctx);
      return false;
    }
    if (reply.accepted !== false) throw new Error("服务未确认发送结果。");
    const reason = safeText(reply.error) || "发送失败";
    markLocalSendFailed(ctx, id, reason);
    addActivity(ctx, { title: "请求被拒绝 · 未执行", time: new Date().toISOString(), meta: reason, tone: "error" });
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
      const reason = issue ? `${issueLabel(issue)}：补全实例设置后再发送。` : safeText(error.details.reason);
      const stage = error.details.stage === "wake" || error.details.stage === "runtime" ? error.details.stage : "kernel";
      const headline = error.code === "DEPLOYMENT_FAILED" ? "环境准备失败，消息未发送。" : REJECTED_HEADLINES[stage];
      markLocalSendFailed(ctx, id, reason || headline);
      if (!local.optimistic) setNotice(ctx, reason || headline, "error");
      // A failed start leaves the session unavailable; show that state instead of the stale one.
      if (stage !== "wake") void getJson(`${ctx.apiRoot}/sessions/${encodeURIComponent(name)}`).then((value) => { if (matches() && isCurrent()) ingestSnapshot(ctx, value); }, () => {});
      addActivity(ctx, { title: headline, time: new Date().toISOString(), meta: reason || error.message, tone: "error" });
      persistCurrentSession(ctx);
      return false;
    }
    if (current?.status === "failed" || (error instanceof RequestError && error.status >= 400 && error.status < 500 && error.status !== 408)) {
      const reason = current?.error || (error instanceof RequestError ? error.message : "发送失败");
      markLocalSendFailed(ctx, id, reason);
      if (!local.optimistic) setNotice(ctx, reason, "error");
      persistCurrentSession(ctx);
      return false;
    }
    const reason = error instanceof RequestError && (error.code === "TIMEOUT" || error.status === 408 || error.status === 504) ? "发送超时" : "连接中断";
    const unconfirmable = local.streamId === null ? true : undefined;
    patchSession(ctx, {
      localMessages: new Map(ctx.state.session.localMessages).set(id, { ...local, status: "unknown", error: reason, unconfirmable }),
      transcriptRevision: ctx.state.session.transcriptRevision + 1,
    });
    if (!local.optimistic) setNotice(ctx, reason, "warning");
    addActivity(ctx, { title: "发送结果未知 · 未自动重发", time: new Date().toISOString(), meta: error instanceof Error ? error.message : reason, tone: "error" });
    persistCurrentSession(ctx);
    confirmUnknownSends(ctx);
    return false;
  }
}

/** Control input (`/name`) runs as a command, not a message, so the transcript gets no copy of it. Matches the Gateway's parseSlash. */
function isControlInput(message: string, mode: "plain" | "auto") {
  return mode === "auto" && message.trimStart().startsWith("/");
}

function withoutSend(ctx: StoreContext, id: string) {
  return new Map([...ctx.state.session.localMessages].filter(([key]) => key !== id));
}
