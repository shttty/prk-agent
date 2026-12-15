import { errorMessage } from "../requests/error-message.ts";
import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import type { RecoverySelection } from "./session-management-types.ts";
import { patchSession } from "../updates/patch-session.ts";
import { withPending } from "../updates/with-pending.ts";
import { postJson } from "../requests/post-json.ts";
import { normalizeSession } from "../../payloads/normalize-session.ts";
import { normalizeSnapshot } from "../../payloads/normalize-snapshot.ts";
import { patch } from "../updates/patch.ts";
import { mergeEntry } from "../updates/merge-entry.ts";
import { selectSession } from "../selection/select-session.ts";
import { setBanner } from "../notices/set-banner.ts";
import { setNotice } from "../notices/set-notice.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { issueLabel } from "../../../instances/configuration-issue/issue-label.js";

export async function recoverSession(ctx: StoreContext, mode: "new" | "auto", selection?: RecoverySelection): Promise<boolean> {
  const name = ctx.state.selectedSessionId;
  const sessionRow = name ? ctx.state.sessions.get(name) : null;
  if (!name || !sessionRow || ctx.state.session.pending.has("recovering")) return false;
  const settledIdle = mode === "new" && sessionRow.state === "idle" && !sessionRow.compacting && !ctx.state.session.pending.has("nativeActionPending");
  if (!settledIdle && !["closed", "sleeping", "unavailable"].includes(sessionRow.state)) return false;
  if (selection && (mode !== "new" || !selection.target)) return false;
  patchSession(ctx, { error: null, pending: withPending(ctx.state.session.pending, "recovering", true) });
  const stage = sessionRow.state === "sleeping" ? "wake" : "kernel";
  try {
    const value = await postJson(`${ctx.apiRoot}/sessions/${encodeURIComponent(name)}/recover`, {
      mode,
      ...(selection ? { target: selection.target, ...(selection.cwd ? { cwd: selection.cwd } : {}) } : {}),
    });
    const restored = isRecord(value) ? normalizeSession(value.session) : null;
    const snapshot = isRecord(value) ? normalizeSnapshot(value.snapshot) : null;
    const recovery = restored?.recovery;
    if (!restored || !snapshot || !recovery || restored.sessionId !== name || (recovery.status !== "unavailable" && recovery.status !== "new")) {
      throw new Error(t("session.recover.refresh"));
    }
    if (ctx.state.selectedSessionId !== name) return false;
    patch(ctx, { sessions: mergeEntry(ctx.state.sessions, name, restored), session: { ...ctx.state.session, pending: withPending(ctx.state.session.pending, "recovering", false) } });
    await selectSession(ctx, name, { snapshot });
    // A move to an instance that still needs settings is saved and the session stays asleep: done, not a failure.
    const issue = restored.configurationIssue;
    if (selection && issue) {
      patchSession(ctx, { recoveryMessage: "" });
      setNotice(ctx, t("session.recover.switched", { issue: issueLabel(issue) }), "notice");
      return true;
    }
    if (recovery.status === "unavailable") {
      const detail = issue ? t("session.recover.setup", { issue: issueLabel(issue) }) : errorMessage(recovery);
      patchSession(ctx, { recoveryMessage: detail });
      const banner = selection
        ? detail ? t("session.recover.startDetail", { detail }) : t("session.recover.start")
        : detail ? t("session.recover.failedDetail", { detail }) : t("session.recover.failed");
      setBanner(ctx, banner, "error", { kind: "recovery", stage, code: issue?.code ?? recovery.code });
      return false;
    }
    patchSession(ctx, { recoveryMessage: "" });
    return true;
  } catch (error) {
    if (ctx.state.selectedSessionId === name) {
      patchSession(ctx, { error: error instanceof Error ? error.message : t("session.recover.error"), banner: { text: t("session.recover.banner"), tone: "warning", kind: "recovery", stage }, pending: withPending(ctx.state.session.pending, "recovering", false) });
    }
    return false;
  } finally { if (ctx.state.session.pending.has("recovering")) patchSession(ctx, { pending: withPending(ctx.state.session.pending, "recovering", false) }); }
}
