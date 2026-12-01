import { defineTool } from "@earendil-works/pi-coding-agent";
import type { FilesContext } from "./file-types.ts";
import { execute } from "./execute-operation.ts";
import { resultRenderer } from "./render-result.ts";
import { editSchema } from "./file-schema.ts";
import { renderEditCall } from "./render-edit-call.ts";
export function createEdit(ctx: FilesContext) {
  return defineTool({
      name: "edit",
      label: "Edit target file",
      description: "Apply exact replacements to a UTF-8 target file. Matching normalizes CRLF to LF, skips a leading BOM and treats bare CR as content. Overlapping occurrences are ambiguous. One atomic write preserves the BOM and first newline style. Limits checked before writing: 1 MiB request, 200 MiB file, 256 KiB combined result/diff/patch. Live local Vim/Emacs locks reject writes.",
      promptSnippet: "Apply sequential, unique exact-text replacements on the target machine",
      promptGuidelines: ["Use the shortest unique oldText."],
      parameters: editSchema,
      async execute(id, input, signal) { return execute(ctx, "edit", editSchema, id, input, signal); },
      renderCall: renderEditCall,
      ...resultRenderer,
  });
}
