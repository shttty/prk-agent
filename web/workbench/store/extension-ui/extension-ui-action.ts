import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import { patchSession } from "../updates/patch-session.ts";
import { setError } from "../notices/set-error.ts";
import { postJson } from "../requests/post-json.ts";
import { nativePath } from "../native-actions/native-path.ts";
import { requestId } from "../requests/request-id.ts";
import { nativeActionResult } from "../native-actions/native-action-result.ts";
import { nativeCodeText } from "../../payloads/native-code-text.ts";
import { nativeRequestFailure } from "../native-actions/native-request-failure.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { acceptExtensionUi } from "./accept-extension-ui.ts";

const FINISHED = ["completed", "cancelled"];

/** One extension UI operation of the selected session. Resolves with the answer's data, or null when it was refused, failed or the page moved on. */
export async function extensionUiAction(ctx: StoreContext, operation: string, args: Record<string, unknown> = {}): Promise<Record<string, unknown> | null> {
  const renderRequest = operation === "render" ? ctx.state.session.extensionUiRenderRequest + 1 : 0;
  if (renderRequest) patchSession(ctx, { extensionUiRenderRequest: renderRequest }, { displayOnly: true });
  const name = ctx.state.selectedSessionId;
  if (!name || ctx.state.session.connection !== "connected") return null;
  const hostState = ctx.state.session.snapshot?.state;
  const background = operation === "render" || operation === "editor" || (operation === "autocomplete" && args.autocompleteOperation !== "apply");
  if (background && hostState !== "idle" && hostState !== "background" && hostState !== "running" && hostState !== "cancel_requested") return null;
  const report = (status: string, detail: string) => {
    if (background && status === "unavailable") return;
    if (status === "unavailable") return setError(ctx, t("workbench.extension.unavailable"));
    const fact = background
      ? detail ? t("workbench.extension.updateDetail", { detail }) : t("workbench.extension.update")
      : detail ? t("workbench.extension.failedDetail", { detail }) : t("workbench.extension.failed");
    setError(ctx, fact);
  };
  const token = ctx.selectionToken;
  const clientId = ctx.state.session.extensionUiClientId;
  const current = () => !ctx.disposed && token === ctx.selectionToken && ctx.state.selectedSessionId === name && clientId === ctx.state.session.extensionUiClientId;
  try {
    const result = await postJson(nativePath(ctx, name), {
      requestId: requestId(),
      action: "extension-ui",
      args: { ...args, operation, clientId },
    });
    if (!current()) return null;
    if (operation === "render" && renderRequest < ctx.state.session.extensionUiRenderAcceptedRequest) return null;
    if (nativeActionResult(result) && !FINISHED.includes(result.status)) {
      report(result.status, nativeCodeText(result.code, result.params));
      return null;
    }
    const data = isRecord(result) ? (isRecord(result.data) ? result.data : result) : null;
    if (!data || data.streamId !== ctx.state.session.streamId) return null;
    if (operation === "render") acceptExtensionUi(ctx, data, { renderRequest });
    else if (isRecord(data.extensionUi)) acceptExtensionUi(ctx, data.extensionUi, { editorReply: operation === "editor" });
    if (typeof data.status === "string" && !FINISHED.includes(data.status)) {
      report(data.status, nativeCodeText(data.code, data.params));
      return null;
    }
    return data;
  } catch (error) {
    if (current()) {
      const { code, params } = nativeRequestFailure(error);
      report("failed", nativeCodeText(code, params));
    }
    return null;
  }
}
