import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { toolLazy } from "../../../config/capabilities/resolve-tool-lazy.ts";
import { isLibraryCallback } from "../../../codemode/kernel-protocol/is-library-callback.ts";
import type { DeclarationTool } from "../../tool-declarations/declaration-types.ts";
import { META_TOOL_NAMES } from "../../tool-declarations/meta-tool-names.ts";
import { toolSource } from "../capabilities/classify-tool.ts";
import { toolEnabled } from "../capabilities/is-tool-enabled.ts";
import { lazyLayers } from "../capabilities/read-lazy-layers.ts";
import type { RuntimeContext } from "../runtime-state.ts";
import { localEnabled } from "../configuration/read-native-tools.ts";
import { KERNEL_CELL_TOOLS } from "../../../plugins/kernel/register-cell-tools.ts";
import { orderTools } from "../../../plugins/tool-search/order-tools.ts";
import { KERNEL_PLUGIN_GROUP } from "../../../plugins/kernel/plugin-identity.ts";
import { SESSIONS_PLUGIN_GROUP } from "../../../plugins/sessions/plugin-identity.ts";
import { ASK_PLUGIN_GROUP } from "../../../plugins/ask/plugin-identity.ts";
import { SKILL_TOOLS_PLUGIN_GROUP } from "../../../plugins/skill-tools/plugin-identity.ts";
import { MEMORY_PLUGIN_GROUP } from "../../../plugins/memory/plugin-identity.ts";
import { PLUGIN_CONFIG_PLUGIN_GROUP } from "../../../plugins/plugin-config/plugin-identity.ts";
import { TERMINALS_PLUGIN_GROUP } from "../../../plugins/terminals/plugin-identity.ts";
import { SHAKE_PLUGIN_GROUP } from "../../../plugins/shake/plugin-identity.ts";
import { TOOL_LIBRARY_PLUGIN_GROUP } from "../../../plugins/tool-library/plugin-identity.ts";

/** PRK's own plugins: their tools are always in the code-mode catalog; codemode.inlineBudget is for external packages, MCP and saved tools. */
const BUILTIN_GROUPS = new Set([KERNEL_PLUGIN_GROUP, SESSIONS_PLUGIN_GROUP, ASK_PLUGIN_GROUP, SKILL_TOOLS_PLUGIN_GROUP, MEMORY_PLUGIN_GROUP,
  PLUGIN_CONFIG_PLUGIN_GROUP, TERMINALS_PLUGIN_GROUP, SHAKE_PLUGIN_GROUP, TOOL_LIBRARY_PLUGIN_GROUP]);

/** Every tool the request projection and the Gateway callbacks look at, with what the model-facing text needs beyond Pi's ToolInfo: switch state, group, outputSchema. */
export function declarationTools(ctx: RuntimeContext, session: AgentSession | undefined = ctx.callbackSession): DeclarationTool[] {
  const layers = lazyLayers(ctx);
  return orderTools(session?.getAllTools() ?? ctx.toolInventory)
    .filter((tool) => !isLibraryCallback(tool.name) && !Object.hasOwn(META_TOOL_NAMES, tool.name) && (!ctx.nativeNames.has(tool.name) || localEnabled(ctx)))
    .map((tool) => {
      const enabled = toolEnabled(ctx, tool.name) && (!Object.hasOwn(KERNEL_CELL_TOOLS, tool.name) || ctx.python.asyncExecution());
      const group = toolSource(ctx, tool).group;
      const lazy = toolLazy({ name: tool.name, group, exposure: tool.exposure, enabled }, layers);
      const definition = session?.getToolDefinition(tool.name);
      return { ...tool, promptSnippet: definition?.promptSnippet, outputSchema: definition?.outputSchema, group,
        native: ctx.nativeNames.has(tool.name), builtin: BUILTIN_GROUPS.has(group), enabled,
        lazy: lazy?.available === true && lazy.enabled,
        callable: tool.exposure !== "model-only" && tool.exposure !== "hidden",
      };
    });
}
