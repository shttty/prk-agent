import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { JsonValue } from "@earendil-works/pi-ai";
import { Type } from "typebox";
import type { ToolLibrary } from "../../codemode/tool-library/assemble-tool-library.ts";
import { metadataSchema } from "../../codemode/tool-library/library-schema.ts";
import type { LearningChange } from "./review-types.ts";
import { validateToolSource } from "./validate-tool-source.ts";

const outputSchema = Type.Object({}, { additionalProperties: true });

/** Saves one validated, reusable, deterministic synchronous Python function into ToolLibrary staging. */
export function createToolReviewTool(
  library: ToolLibrary,
  reservedNames: () => readonly string[],
  onChange: (change: LearningChange) => void,
): AgentTool<typeof metadataSchema> {
  return {
    name: "prk_library_save",
    label: "Save Python tool",
    description: "Persist a reusable, deterministic, synchronous Python function (def <name>(...)) into the shared staging tool library.",
    parameters: metadataSchema,
    outputSchema,
    executionMode: "sequential",
    execute: async (_id, request, signal) => {
      signal?.throwIfAborted();
      const validated = validateToolSource(request, reservedNames());
      const entry = library.save(validated);
      onChange({ kind: "tool", name: entry.name, version: entry.version, status: entry.status });
      const response = { tool: entry };
      return { content: [{ type: "text" as const, text: JSON.stringify(response) }], structuredContent: response as unknown as JsonValue, details: response };
    },
  };
}
