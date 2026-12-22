import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import type { NativeFeedback } from "../store-types.ts";
import type { NativeFallback } from "./native-action-types.ts";
import { nativeActionResult } from "./native-action-result.ts";
import { safeText } from "../../payloads/safe-text.ts";
import { sessionRequestCurrent } from "../selection/session-request-current.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { patch } from "../updates/patch.ts";
import { setShowImages } from "../set-show-images.ts";
import { joinDrafts } from "../drafts/join-drafts.ts";
import { unpackDraft } from "../drafts/unpack-draft.ts";
import { persistCurrentSession } from "../drafts/persist-current-session.ts";
import { flushScroll } from "../drafts/flush-scroll.ts";
import { setNotice } from "../notices/set-notice.ts";
import { copyLiteral } from "../../../chat/clipboard/copy-literal.js";
import { normalizeSession } from "../../payloads/normalize-session.ts";
import { selectSession } from "../selection/select-session.ts";
import { ingestSnapshot } from "../session-stream/ingest-snapshot.ts";
import { loadNativeCatalog } from "./load-native-catalog.ts";
import { closeEventSource } from "../session-stream/close-event-source.ts";
import { clearSessionState } from "../selection/clear-session-state.ts";
import { replaceViewQuery } from "../selection/replace-view-query.ts";
import { upsertNativeFeedback } from "./upsert-native-feedback.ts";
import { setError } from "../notices/set-error.ts";
import { nativeCodeText } from "../../payloads/native-code-text.ts";
import { addActivity } from "../notices/add-activity.ts";
import { lightSettingChanges } from "./light-setting-changes.ts";
import { LIGHT_SETTINGS, updateLightSetting } from "./update-light-setting.ts";

const QUIET_NOTICES = {
  reload: "nativeActions.result.reload",
  tree: "nativeActions.result.tree",
  clone: "nativeActions.result.clone",
} as const;

const ACTIVITY_TITLE_KEYS = {
  completed: "nativeActions.activity.completed",
  running: "nativeActions.activity.running",
  failed: "nativeActions.activity.failed",
  cancelled: "nativeActions.activity.cancelled",
  unavailable: "nativeActions.activity.unavailable",
  unknown: "nativeActions.activity.unknown",
} as const;
const ACTIVITY_TITLES: Partial<Record<string, (typeof ACTIVITY_TITLE_KEYS)[keyof typeof ACTIVITY_TITLE_KEYS]>> = ACTIVITY_TITLE_KEYS;

/** Show a native action's outcome: the transcript feedback and every page effect its `data` asks for. */
export async function applyNativeActionResult(ctx: StoreContext, result: unknown, fallback: NativeFallback, { transcript = true, preserveDraft = false, reportFailure = true }: { transcript?: boolean; preserveDraft?: boolean; reportFailure?: boolean } = {}): Promise<NativeFeedback> {
  const feedback: NativeFeedback = nativeActionResult(result)
    ? { ...result, requestId: safeText(result.requestId) || fallback.requestId, action: safeText(result.action) || fallback.action }
    : { ...fallback, status: "failed" };
  const completed = feedback.status === "completed";
  const isCurrent = sessionRequestCurrent(ctx);
  const data = isRecord(feedback.data) ? feedback.data : {};
  if (completed && feedback.action === "dequeue") {
    const messages = Array.isArray(data.messages) ? data.messages.map(safeText).filter(Boolean) : [];
    if (!messages.length && typeof data.text === "string") messages.push(data.text);
    patch(ctx, { ...joinDrafts(ctx.state, ...messages.map(unpackDraft)), session: { ...ctx.state.session, transcriptRevision: ctx.state.session.transcriptRevision + 1 } });
    persistCurrentSession(ctx);
    setNotice(ctx, messages.length ? t("nativeActions.result.dequeued", { count: messages.length }) : t("nativeActions.result.empty"), "notice");
  }
  if (completed && !preserveDraft && feedback.action === "tree" && typeof data.editorText === "string") {
    patch(ctx, { draft: data.editorText, session: { ...ctx.state.session, transcriptRevision: ctx.state.session.transcriptRevision + 1 } });
    persistCurrentSession(ctx);
  }
  if (completed && typeof data.content === "string" && (data.download === true || typeof data.filename === "string")) {
    const blob = new Blob([data.content], { type: safeText(data.mimeType) || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = safeText(data.filename) || "pi-session-export.txt";
    anchor.rel = "noopener";
    anchor.click();
    URL.revokeObjectURL(url);
  }
  const clipboardText = feedback.action === "tree-copy" && Array.isArray(data.tree)
    ? JSON.stringify(data.tree, null, 2)
    : typeof data.text === "string" ? data.text : typeof data.content === "string" ? data.content : "";
  if (completed && (feedback.action === "copy" || feedback.action === "tree-copy" || data.clipboard === true) && clipboardText) {
    const copied = await copyLiteral(clipboardText);
    if (!isCurrent()) return feedback;
    setNotice(ctx, copied ? t("nativeActions.result.copied") : t("nativeActions.result.copyFailed"), copied ? "notice" : "error");
  }
  if (completed && feedback.action === "settings" && isRecord(data.showImages) && typeof data.showImages.requested === "boolean") {
    setShowImages(ctx, data.showImages.requested);
    setNotice(ctx, data.showImages.requested ? t("nativeActions.result.shown") : t("nativeActions.result.hidden"), "notice");
  }
  const managed = normalizeSession(data.session);
  if (completed && managed) {
    patch(ctx, { sessions: new Map(ctx.state.sessions).set(managed.sessionId, managed) });
    const shouldSelect = data.selected === true || managed.sessionId !== ctx.state.selectedSessionId;
    if (shouldSelect) {
      await selectSession(ctx, managed.sessionId, isRecord(data.snapshot) ? { snapshot: data.snapshot } : {});
    } else if (isRecord(data.snapshot)) {
      ingestSnapshot(ctx, data.snapshot);
      await loadNativeCatalog(ctx, managed.sessionId);
    }
    if (!isCurrent()) return feedback;
  }
  if (completed && Object.hasOwn(LIGHT_SETTINGS, feedback.action)) updateLightSetting(ctx, lightSettingChanges(data));
  if (completed && feedback.action === "quit") {
    flushScroll(ctx);
    persistCurrentSession(ctx);
    ++ctx.selectionToken;
    closeEventSource(ctx);
    clearSessionState(ctx);
    replaceViewQuery(null);
    patch(ctx, { selectedSessionId: null });
  }
  if (!transcript && completed) {
    const notices: Record<string, typeof QUIET_NOTICES[keyof typeof QUIET_NOTICES]> = QUIET_NOTICES;
    const key = notices[feedback.action];
    const quiet = feedback.action === "export" ? t("nativeActions.result.exported", { filename: safeText(data.filename) || t("nativeActions.result.sessionFile") }) : key ? t(key) : undefined;
    if (quiet) setNotice(ctx, quiet, "notice");
  }
  const outcome = nativeCodeText(feedback.code, feedback.params);
  if (transcript && !(feedback.action === "compact" && feedback.status === "running")) upsertNativeFeedback(ctx, feedback);
  else if (reportFailure && !["completed", "running"].includes(feedback.status)) setError(ctx, outcome || t("nativeActions.result.failed"));
  const succeeded = ["completed", "running"].includes(feedback.status);
  // A control's successful change is visible on the control itself; the activity log keeps typed commands and failures.
  if (transcript || !succeeded) addActivity(ctx, { title: t(ACTIVITY_TITLES[feedback.status] ?? ACTIVITY_TITLE_KEYS.unknown), time: new Date().toISOString(), meta: outcome, tone: succeeded ? "" : "error" });
  return feedback;
}
