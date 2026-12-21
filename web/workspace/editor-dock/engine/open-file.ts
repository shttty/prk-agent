import { findPanelByPath } from "../../editor-layout/find-panel-by-path.ts";
import { FILE_COMPONENT } from "../../editor-layout/editor-layout-constants.ts";
import { newPanelId } from "../../editor-layout/new-panel-id.ts";
import { baseName } from "../../file-paths/base-name.ts";
import type { EngineContext } from "./engine-types.ts";

export function openFile(ctx: EngineContext, path: string) {
  const existing = findPanelByPath(ctx.panels(), path);
  if (existing) { ctx.api.getPanel(existing)?.api.setActive(); return existing; }
  const id = newPanelId();
  ctx.api.addPanel({ id, component: FILE_COMPONENT, title: baseName(path), params: { path } });
  return id;
}
