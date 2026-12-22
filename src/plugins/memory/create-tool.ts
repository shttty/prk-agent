import { defineTool } from "@earendil-works/pi-coding-agent";
import type { Static } from "typebox";
import { WireError } from "../../gateway/wire/create-error.ts";
import type { MemoryContext, MemoryResult, MemoryStore } from "../../sessions/memory/memory-types.ts";
import { MAIN_MEMORY_SCHEMA, MEMORY_REQUEST_SCHEMA, mainResultSchema, savedSchema } from "../../sessions/memory/memory-schema.ts";
import { selectMemory } from "../../sessions/memory/select-memory.ts";
import type { SessionsGateway } from "../sessions/gateway-types.ts";
import { response } from "../sessions/tools/format-response.ts";
import { CAPACITY_GUIDANCE, describeMemoryTool, MEMORY_TOOL_NAME } from "./tool-metadata.ts";

export function createMemoryTool(store: MemoryStore, scope: MemoryContext, writable: () => boolean,
  saved: (result: MemoryResult) => void | Promise<void>, sessions?: SessionsGateway) {
  const main = sessions?.isMain() && sessions.workbenchAdmin;
  let layers;
  try { layers = store.settings().layers; } catch { layers = undefined; }
  return defineTool({
    name: MEMORY_TOOL_NAME, label: "Memory",
    description: describeMemoryTool(layers, Boolean(main)),
    parameters: main ? MAIN_MEMORY_SCHEMA : MEMORY_REQUEST_SCHEMA,
    outputSchema: main ? mainResultSchema : savedSchema,
    executionMode: "sequential",
    async execute(_id, request: Static<typeof MAIN_MEMORY_SCHEMA>, signal) {
      signal?.throwIfAborted();
      if (!writable()) throw new Error("Memory is disabled in this session.");
      let context = scope;
      let result;
      try {
        if (request.query || request.layer || request.instance || request.project) {
          if (!main || !sessions?.isMain()) throw new WireError("INVALID_REQUEST", "Memory scope selection requires main.");
          const selected = selectMemory(store, scope, request, main.listInstances());
          if (selected.response) return response(selected.response);
          context = selected.scope;
        }
        result = store.apply({ operations: request.operations }, context);
      } catch (error) {
        if (!(error instanceof WireError)) throw error;
        const capacity = error.details?.overLimit === true;
        const text = capacity ? `${error.message} ${CAPACITY_GUIDANCE}` : error.message;
        return { isError: true, content: [{ type: "text" as const, text }], details: { rejected: !capacity } };
      }
      await saved(result);
      return response({ usage: result.usage, message: result.message });
    },
  });
}
