import type { EngineContext } from "./engine-types.ts";

export const panelsOf = (ctx: EngineContext, component: string) => ctx.api.panels.filter((panel) => panel.api.component === component).flatMap((panel) => {
  const path = panel.params.path;
  return path === undefined ? [] : [{ id: panel.id, path }];
});
