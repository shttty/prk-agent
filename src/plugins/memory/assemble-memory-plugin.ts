import type { HostedExtensionUI } from "../../sessions/extension-ui/ui-types.ts";
import type { ExtensionFactory } from "@earendil-works/pi-coding-agent";
import type { MemoryContext, MemoryResult, MemoryStore } from "../../sessions/memory/memory-types.ts";
import type { SessionsGateway } from "../sessions/gateway-types.ts";
import { renderReminder } from "./prompt/memory-reminder/render.ts";
import { reportRejection } from "./report-rejection.ts";
import { createMemoryTool } from "./create-tool.ts";
import { renderMemory } from "./prompt/render.ts";

export function assembleMemoryPlugin(store: MemoryStore | undefined, scope: MemoryContext, runtime: {
  enabled(): boolean;
  callableTools(): readonly string[];
  writable(): boolean;
  ui?(): HostedExtensionUI | undefined;
  toggleReadOnly?(): boolean;
  sessions?: SessionsGateway | undefined;
  saved?(result: MemoryResult): void | Promise<void>;
}): ExtensionFactory {
  return (pi) => {
    if (!store) return;
    let inputs = 0;
    let calls = 0;
    const reset = () => { inputs = calls = 0; };
    pi.registerTool(createMemoryTool(store, scope, runtime.writable, (result) => {
      reset();
      return runtime.saved?.(result);
    }, runtime.sessions));
    pi.registerCommand("memories", {
      description: "/memories readonly",
      handler: async (input, ctx) => {
        const host = runtime.ui?.();
        if (!host || !runtime.toggleReadOnly) throw new Error("Memory commands require a hosted session.");
        if (!runtime.enabled()) {
          host.notice({ code: "UNAVAILABLE", message: "Memory disabled.", details: { reason: "memories-disabled" } }, "error");
        } else if (input.trim() !== "readonly") {
          host.notice({ code: "INVALID_REQUEST", message: "Invalid memory command.", details: { reason: "memories-usage" } }, "error");
        } else if (!ctx.isIdle()) {
          host.notice({ code: "BUSY", message: "Session busy.", details: { reason: "memories-busy" } }, "warning");
        } else {
          const readOnly = runtime.toggleReadOnly();
          reset();
          host.notice({ message: "Memory mode changed.", details: { reason: readOnly ? "memories-readonly" : "memories-writable" } }, "info");
        }
      },
    });
    pi.on("input", (event) => { if (event.source !== "extension" && runtime.writable()) inputs++; });
    // The SDK can reject arguments before execute, including nested calls from the kernel.
    const proposals = new Map<string, unknown>();
    pi.on("tool_execution_start", (event) => {
      if (event.toolName === "memory") proposals.set(event.toolCallId, event.args);
    });
    pi.on("tool_execution_end", (event) => {
      if (event.toolName !== "memory") {
        if (!event.parentToolCallId && runtime.writable()) calls++;
        return;
      }
      const args = proposals.get(event.toolCallId);
      proposals.delete(event.toolCallId);
      if (event.isError && (event.durationMs === undefined || event.result.details?.rejected)) {
        reportRejection(runtime.ui?.(), scope, store.settings().layers, args);
      }
    });
    const readSettings = () => { try { return store.settings(); } catch { return undefined; } };
    const render = () => {
      const settings = readSettings();
      const main = Boolean(runtime.sessions?.workbenchAdmin && runtime.sessions.isMain());
      const content = runtime.enabled() ? renderMemory(runtime.callableTools(), settings?.layers, scope.project, main) : "";
      return { settings, main, content };
    };
    pi.on("context_with_system", (event) => {
      const { content } = render();
      return { messages: event.messages.map((message) => message.role !== "system" ? message : {
        ...message, sections: { ...message.sections, memory: content ? `<memory>\n${content}\n</memory>` : null },
      }) };
    });
    // Persisted by Pi as a custom message after the input, then replayed unchanged on every later request.
    pi.on("before_agent_start", () => {
      const { settings, main, content } = render();
      if (!content || !settings?.review.enabled) { reset(); return; }
      if (inputs < settings.review.userTurns && calls < settings.review.toolCalls) return;
      reset();
      const reminder = renderReminder(settings.layers, scope.project, main);
      if (reminder) return { message: { customType: "memory-reminder", content: reminder, display: false } };
    });
  };
}
