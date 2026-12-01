import { Type } from "typebox";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export function registerMemoryTool(pi: ExtensionAPI, request?: (max: string, reason: string, signal?: AbortSignal) => Promise<string>) {
  pi.registerTool({ name: "kernel_memory", label: "Kernel memory limit", exposure: "model-only", executionMode: "sequential",
    description: "Ask the user to raise this running kernel's memory limit for its current generation only. Use the configured memoryMax format, e.g. 6G, and explain why.",
    parameters: Type.Object({ max: Type.String(), reason: Type.String({ minLength: 1, pattern: "\\S" }) }, { additionalProperties: false }),
    async execute(_id, { max, reason }, signal) {
      if (!request) throw new Error("Kernel memory approval is unavailable in this session.");
      const memoryMax = await request(max, reason, signal);
      return { content: [{ type: "text", text: `Kernel memory.max is now ${memoryMax} bytes for this generation.` }], details: { memoryMax } };
    },
  });
}
