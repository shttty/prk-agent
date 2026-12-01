import { defineTool } from "@earendil-works/pi-coding-agent";
import type { FilesContext } from "./file-types.ts";
import { execute } from "./execute-operation.ts";
import { resultRenderer } from "./render-result.ts";
import { readSchema } from "./file-schema.ts";
import { renderReadCall } from "./render-read-call.ts";
export function createRead(ctx: FilesContext) {
  return defineTool({
      name: "read",
      label: "Read target file",
      description: "Read a UTF-8 page on the target; bare CR is content. For kernel-nested reads, the kernel returns the page directly and the Gateway sends only a plugin notice.",
      promptSnippet: "Read a bounded page from a target-machine file",
      parameters: readSchema,
      async execute(id, input, signal) { return execute(ctx, "read", readSchema, id, input, signal); },
      renderCall: renderReadCall,
      ...resultRenderer,
  });
}
