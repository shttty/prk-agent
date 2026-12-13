import type { ExtensionAPI, ExtensionContext, ToolDefinition } from "@earendil-works/pi-coding-agent";
import { createNativeToolDefinitions } from "../../../sessions/native-coding/create-native-tool-definitions.ts";
import { workspaceFileName } from "../../../codemode/kernel-protocol/workspace-file.ts";
import type { GenerationContext, Registration } from "../generation-types.ts";
import { executeTool } from "./execute-tool.ts";
import { request } from "../requests/request.ts";
import { snapshot } from "../snapshots/capture-session-snapshot.ts";
import { registerLifecycle } from "./register-lifecycle.ts";

export function register(ctx: GenerationContext, pi: ExtensionAPI, registration: Registration): void {
    const nativeDefinitions = ctx.options.nativeTools ? createNativeToolDefinitions(ctx.options.cwd) : [];
    for (const { toolId, piNativeTool, ...metadata } of registration.tools) {
      const native = piNativeTool ? nativeDefinitions.find((tool) => tool.name === metadata.name) : undefined;
      if (piNativeTool && !native) throw new Error(`Unexpected remote Pi native tool: ${metadata.name}`);
      // Only public native definitions supply local argument preparation/rendering.
      // Execute is always the target stub, never the definition's local executor.
      const tool = { ...native, ...metadata, execute: async (toolCallId, args, signal, update, sdkContext) => executeTool(ctx, pi, toolId, toolCallId, args, signal, update, sdkContext) } satisfies ToolDefinition;
      pi.registerTool(tool);
    }
    for (const command of registration.commands) {
      pi.registerCommand(command.name, {
        description: command.description,
        async handler(args, sdkContext) {
          await request(ctx, "command", { name: command.name, args, snapshot: snapshot(ctx, pi, sdkContext) }, { signal: sdkContext.signal });
        },
      });
    }
    for (const { event, handlerId } of registration.handlers) {
      if (event === "session_shutdown") continue;
      // Registration names were validated by the remote capability table. Pi owns handler ordering/results.
      const on = pi.on as unknown as (name: string, handler: (event: Record<string, unknown>, sdkContext: ExtensionContext) => Promise<unknown>) => () => void;
      on(event, async (input, sdkContext) => {
        if ((event === "tool_call" || event === "tool_result") && typeof input.toolName === "string" && workspaceFileName(input.toolName)) return;
        const { signal, ...eventData } = input;
        const callbackSignal = (signal as AbortSignal | undefined) ?? sdkContext.signal;
        const reply = await request(ctx, "event", {
          handlerId, event: eventData, snapshot: snapshot(ctx, pi, sdkContext),
          hasSignal: callbackSignal !== undefined, aborted: callbackSignal?.aborted,
        }, { signal: callbackSignal });
        if (event !== "tool_call") return reply;
        // Preserve the input object shared with Pi and subsequent tool_call handlers.
        const { result, input: updated } = reply as { result: unknown; input: Record<string, unknown> };
        const original = input.input as Record<string, unknown>;
        for (const key of Object.keys(original)) delete original[key];
        Object.assign(original, updated);
        return result;
      });
    }
    registerLifecycle(ctx, pi);
}
