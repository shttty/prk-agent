import { dequal } from "dequal";
import type { HostedExtensionUiSnapshot } from "../../../../src/gateway/wire/web-types.ts";
import type { StoreContext } from "../store-context-types.ts";
import type { ExtensionRender } from "./extension-render-types.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { extensionUiRevision } from "./extension-ui-revision.ts";
import { patchSession } from "../updates/patch-session.ts";

type AcceptOptions = { renderRequest?: number; displayOnly?: boolean; editorReply?: boolean };

/** Scalar snapshots and rendered views advance independently within the current stream. */
export function acceptExtensionUi(ctx: StoreContext, value: unknown, { renderRequest, displayOnly = false, editorReply = false }: AcceptOptions = {}): boolean {
  if (!isRecord(value)) return false;
  const revision = extensionUiRevision(value);
  if (revision === null) return false;
  const { session } = ctx.state;
  const previous = extensionUiRevision(renderRequest !== undefined ? session.extensionUiRender : session.extensionUi);
  if (previous !== null && revision < previous) return false;
  // External input boundary: the Gateway builds both shapes; the revision above is the only field the store checks.
  if (renderRequest !== undefined) {
    const held = session.extensionUiRender;
    const render = reuseFields(held, value as unknown as ExtensionRender);
    if (render.tools && render.tools !== held?.tools) render.tools = reuseFields(held?.tools, render.tools);
    if (render.toolErrors && render.toolErrors !== held?.toolErrors) render.toolErrors = reuseFields(held?.toolErrors, render.toolErrors);
    patchSession(ctx, { extensionUiRender: render, extensionUiRenderAcceptedRequest: renderRequest });
  } else {
    const held = session.extensionUi;
    const snapshot = reuseFields(held, value as unknown as HostedExtensionUiSnapshot);
    // Browser mirrors can share the event stream's display frame; plugin edits and dialogs stay immediate.
    const mirror = editorReply && snapshot.editor.clientId === session.extensionUiClientId && snapshot.prompts === held?.prompts;
    const defer = displayOnly || mirror;
    if (snapshot !== held || (!defer && ctx.displayNotifyCancel)) patchSession(ctx, { extensionUi: snapshot }, { displayOnly: defer });
  }
  return true;
}

// HTTP replies and host events deserialize fresh objects. Equal revisions alone do not imply equal views.
function reuseFields<T extends object>(previous: T | null | undefined, incoming: T): T {
  if (!previous) return incoming;
  const next = { ...incoming };
  let unchanged = true;
  for (const key in next) {
    if (dequal(previous[key], next[key])) next[key] = previous[key];
    else unchanged = false;
  }
  return unchanged && Object.keys(previous).length === Object.keys(next).length ? previous : next;
}
