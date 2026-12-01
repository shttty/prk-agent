import { Type } from "typebox";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export function registerMemoryTool(pi: ExtensionAPI, request?: (max: string, reason: string, signal?: AbortSignal) => Promise<string>) {
  pi.registerTool({ name: "kernel_memory", label: "Kernel memory limit", exposure: "model-only", executionMode: "sequential",
    description: "Request a higher memory limit for this running kernel's current generation only. The user decides in a top-level session; the parent session decides for a child. Use the configured memoryMax format, e.g. 6G, and explain why.",
    parameters: Type.Object({ max: Type.String(), reason: Type.String({ minLength: 1, pattern: "\\S" }) }, { additionalProperties: false }),
    async execute(_id, { max, reason }, signal) {
      if (!request) throw new Error("Kernel memory approval is unavailable in this session.");
      const memoryMax = await request(max, reason, signal);
      return { content: [{ type: "text", text: `Kernel memory.max is now ${memoryMax} bytes for this generation.` }], details: { memoryMax } };
    },
  });
}
