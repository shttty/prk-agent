import { TERMINAL_COMPONENT } from "../../editor-layout/editor-layout-constants.ts";
import { terminalPanelId } from "../../editor-layout/terminal-panel-id.ts";
import type { EngineContext } from "./engine-types.ts";

/** Make sure shell `name` has its tab (joining the active group). `focus`: it becomes the shown tab, an existing one is
 * activated; otherwise a new tab opens in the background (unless the dock is empty). Returns whether it is now the
 * shown tab because of this call. */
export function openTerminal(ctx: EngineContext, name: string, focus?: boolean) {
  const existing = ctx.api.getPanel(terminalPanelId(name));
  if (existing) {
    if (focus) existing.api.setActive();
    return Boolean(focus);
  }
  const background = !focus && ctx.api.panels.length > 0;
  ctx.api.addPanel({ id: terminalPanelId(name), component: TERMINAL_COMPONENT, title: name, params: { name }, inactive: background });
  return !background;
}
