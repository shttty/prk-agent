import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import { findSessionRow } from "../../payloads/find-session-row.ts";
import { hostState } from "../selection/host-state.ts";
import { requestId } from "../requests/request-id.ts";
import { sessionRequestCurrent } from "../selection/session-request-current.ts";
import { patchSession } from "../updates/patch-session.ts";
import { withPending } from "../updates/with-pending.ts";
import { postJson } from "../requests/post-json.ts";
import { nativePath } from "./native-path.ts";
import { nativeActionResult } from "./native-action-result.ts";
import { applyNativeActionResult } from "./apply-native-action-result.ts";
import { nativeRequestFailure } from "./native-request-failure.ts";
import { lightSettingChanges } from "./light-setting-changes.ts";
import { LIGHT_SETTINGS, updateLightSetting } from "./update-light-setting.ts";

const READ_ONLY_ACTIONS = ["help", "hotkeys", "changelog", "session", "export", "copy", "tree-read", "tree-copy", "tree-filter", "tree-fold", "fork-reply"];

/**
 * Run a native action from a control. Nothing enters the transcript; the outcome shows as a notice, or only on the
 * calling control when `callerReports` is set.
 */
export async function executeNativeAction(ctx: StoreContext, action: string, args: Record<string, unknown> = {}, { callerReports = false }: { callerReports?: boolean } = {}): Promise<boolean> {
  const name = ctx.state.selectedSessionId;
  if (!name) return false;
  if (action === "fork-reply") {
    const label = findSessionRow(ctx.state, name)?.label;
    if (label) args = { ...args, label: t("session.create.forkLabel", { label }) };
  }
  const readOnlyAction = READ_ONLY_ACTIONS.includes(action);
  if (ctx.state.session.connection !== "connected" && !readOnlyAction) return false;
  if (["closed", "closing"].includes(hostState(ctx)) && !readOnlyAction) return false;
  const id = requestId();
  const isCurrent = sessionRequestCurrent(ctx);
  const lightSetting = Object.hasOwn(LIGHT_SETTINGS, action) ? LIGHT_SETTINGS[action] : undefined;
  const blocksNativeActions = !lightSetting && action !== "fork-reply";
  const rollback = lightSetting ? updateLightSetting(ctx, lightSettingChanges({ [lightSetting.field]: args[lightSetting.arg] })) : null;
  patchSession(ctx, { error: null, ...(blocksNativeActions ? { pending: withPending(ctx.state.session.pending, "nativeActionPending", true) } : {}) });
  try {
    const result = await postJson(nativePath(ctx, name), { requestId: id, action, args });
    if (!isCurrent()) return nativeActionResult(result) && ["completed", "running"].includes(result.status);
    const feedback = await applyNativeActionResult(ctx, result, { requestId: id, action }, { transcript: false, reportFailure: !callerReports });
    if (feedback.status !== "completed") rollback?.();
    return ["completed", "running"].includes(feedback.status);
  } catch (error) {
    if (isCurrent()) {
      rollback?.();
      await applyNativeActionResult(ctx, null, { requestId: id, action, ...nativeRequestFailure(error) }, { transcript: false, reportFailure: !callerReports });
    }
    return false;
  } finally {
    if (blocksNativeActions && isCurrent()) patchSession(ctx, { pending: withPending(ctx.state.session.pending, "nativeActionPending", false) });
  }
}
