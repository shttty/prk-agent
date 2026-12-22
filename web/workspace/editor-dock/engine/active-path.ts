import type { EngineContext } from "./engine-types.ts";
import { FILE_COMPONENT } from "../../editor-layout/editor-layout-constants.ts";

export const activePath = (ctx: EngineContext) => (ctx.api.activePanel?.api.component === FILE_COMPONENT ? ctx.api.activePanel.params.path ?? null : null);
