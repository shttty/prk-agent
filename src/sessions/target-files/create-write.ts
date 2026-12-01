import { defineTool } from "@earendil-works/pi-coding-agent";
import type { FilesContext } from "./file-types.ts";
import { execute } from "./execute-operation.ts";
import { resultRenderer } from "./render-result.ts";
import { writeSchema } from "./file-schema.ts";
import { renderWriteCall } from "./render-write-call.ts";
export function createWrite(ctx: FilesContext) {
  return defineTool({
      name: "write",
      label: "Write target file",
      description: "Atomically write UTF-8 on the target, creating missing parent directories. Existing files keep their BOM, first newline style and permissions; new files use the supplied BOM and newlines. Bare CR is content. Limits checked before writing: 1 MiB request, 200 MiB file, 256 KiB result. Live local Vim/Emacs locks reject writes.",
      promptSnippet: "Atomically write a target-machine file",
      parameters: writeSchema,
      async execute(id, input, signal) { return execute(ctx, "write", writeSchema, id, input, signal); },
      renderCall: renderWriteCall,
      ...resultRenderer,
  });
}
