import type { ExtensionFactory } from "@earendil-works/pi-coding-agent";
import type { ToolDiscovery } from "../../sessions/tool-declarations/discovery-types.ts";
import { createDiscoveryTools } from "./create-discovery-tools.ts";
import { renderToolCatalog } from "./prompt/render.ts";

export function assembleToolSearchPlugin(discovery?: ToolDiscovery): ExtensionFactory {
  return (pi) => {
    for (const tool of createDiscoveryTools(discovery)) pi.registerTool(tool);
    if (!discovery) return;
    pi.on("before_agent_start", (event) => {
      const content = renderToolCatalog(discovery.declarations());
      if (content) event.systemPromptOptions.sections.tool_catalog = content;
    });
  };
}
