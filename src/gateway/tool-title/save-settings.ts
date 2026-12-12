import type { HostContext } from "../host/host-state.ts";
import type { ToolTitleSettings } from "../../config/session/session-options.ts";
import { isToolTitleSettings } from "../../config/session/is-tool-title-settings.ts";
import { saveSessionDefaults } from "../session-settings/save-session-defaults.ts";
import { WireError } from "../wire/create-error.ts";

export async function toolTitleSet(ctx: HostContext, request: ToolTitleSettings): Promise<ToolTitleSettings> {
  if (!isToolTitleSettings(request)) throw new WireError("INVALID_REQUEST", "Tool title settings require exactly {enabled: boolean}.");
  return ctx.methods.exclusive(async () => {
    await saveSessionDefaults(ctx, { toolTitle: request.enabled });
    return ctx.methods.toolTitleGet();
  });
}
