import type { HostedExtensionUI } from "../../sessions/extension-ui/ui-types.ts";
import type { ExtensionFactory, InputSource } from "@earendil-works/pi-coding-agent";
import type { MemoryResult, MemoryStore } from "../../sessions/memory/memory-types.ts";
import type { MemoryScope } from "../../sessions/memory-review/review-types.ts";
import { createMemoryTool } from "./create-tool.ts";
import { renderMemory } from "./prompt/render.ts";

export function assembleMemoryPlugin(store: MemoryStore | undefined, scope: MemoryScope, runtime: {
  enabled(): boolean;
  callableTools(): readonly string[];
  writable(): boolean;
  ui?(): HostedExtensionUI | undefined;
  toggleReadOnly?(): boolean;
  input?(source: InputSource): void;
  saved?(result: MemoryResult): void | Promise<void>;
}): ExtensionFactory {
  return (pi) => {
    if (store) pi.registerTool(createMemoryTool(store, scope, runtime.writable, runtime.saved));
    if (store) pi.registerCommand("memories", {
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
          host.notice({ message: "Memory mode changed.", details: { reason: readOnly ? "memories-readonly" : "memories-writable" } }, "info");
        }
      },
    });
    pi.on("input", (event) => { runtime.input?.(event.source); });
    pi.on("context_with_system", (event) => {
      let layers;
      try { layers = store?.settings().layers; } catch { layers = undefined; }
      const content = runtime.enabled() ? renderMemory(runtime.callableTools(), layers) : "";
      return { messages: event.messages.map((message) => message.role !== "system" ? message : {
        ...message, sections: { ...message.sections, memory: content ? `<memory>\n${content}\n</memory>` : null },
      }) };
    });
  };
}
