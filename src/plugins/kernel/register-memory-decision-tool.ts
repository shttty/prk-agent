import { Type } from "typebox";
import { Value } from "typebox/value";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const parameters = Type.Object({ request_id: Type.String({ minLength: 36, maxLength: 36 }), approve: Type.Boolean() }, { additionalProperties: false });

export function registerMemoryDecisionTool(pi: ExtensionAPI, decide?: (requestId: string, approve: boolean) => void) {
  pi.registerTool({ name: "kernel_memory_decide", label: "Decide child kernel memory request", exposure: "model-only", executionMode: "sequential",
    description: "Designated parent: decide once using the requestId from the child's peer message. If unsure, consult the user with ask before deciding.",
    parameters,
    prepareArguments(args) {
      if (!Value.Check(parameters, args)) throw new Error("Expected only request_id (36-character ID) and approve (boolean).");
      return args;
    },
    async execute(_id, { request_id, approve }) {
      if (!decide) throw new Error("Kernel memory decisions are unavailable in this session.");
      decide(request_id, approve);
      return { content: [{ type: "text", text: approve ? "Approved the kernel memory request." : "Denied the kernel memory request." }], details: { approved: approve } };
    },
  });
}
