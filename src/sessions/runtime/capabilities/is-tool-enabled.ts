import { MEMORY_TOOL_NAME } from "../../../plugins/memory/tool-metadata.ts";
import { readNativeSettings } from "../../history/read-native-settings.ts";
import { isLibraryCallback } from "../../../codemode/kernel-protocol/is-library-callback.ts";
import { workspaceFileName } from "../../../codemode/kernel-protocol/workspace-file.ts";
import { ENTRY_SEND_TOOL } from "../../../plugins/sessions/plugin-identity.ts";
import { capabilityEnabled } from "./is-capability-enabled.ts";
import { toolSource } from "./classify-tool.ts";
import { readDelegation } from "../delegation/read-level.ts";
import type { RuntimeContext } from "../runtime-state.ts";

export function toolEnabled(ctx: RuntimeContext, name: string): boolean {
    if (name === MEMORY_TOOL_NAME && ctx.memoryStore && readNativeSettings(ctx.sessionManager, ctx.dependencies.limits).memoryMode?.readOnly) return false;
    if (isLibraryCallback(name)) return true;
    if (workspaceFileName(name)) return false;
    if (name === "session_spawn" && ctx.dependencies.sessions?.isMain()) {
      const spawns = ctx.dependencies.sessions.delegationSettings().delegationPolicies[readDelegation(ctx)]?.spawns;
      if (spawns !== undefined && spawns.length === 0) return false;
    }
    if ((name === "session_open" || name === ENTRY_SEND_TOOL) && !ctx.dependencies.sessions?.isUserSession()) return false;
    if (name === "kernel_code" && ctx.toolMode === "code") return true;
    if (name.startsWith("prk_saved_")) return capabilityEnabled(ctx, `tool:${name}`, "group:tools:library");
    const tool = ctx.toolInventory.find((tool) => tool.name === name) ?? ctx.callbackSession?.getAllTools().find((tool) => tool.name === name);
    if (!tool) return capabilityEnabled(ctx, `tool:${name}`);
    return capabilityEnabled(ctx, `tool:${name}`, toolSource(ctx, tool).group);
  }
