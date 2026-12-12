import { $getRoot, $isElementNode } from "lexical";
import type { TaskDraft } from "../../../workbench/session-storage/session-storage-types.ts";
import { TaskObjectNode } from "./TaskObjectNode.tsx";

/** PlainTextExtension represents hard breaks and tabs as siblings of text nodes. */
export function $readEditorDraft(): TaskDraft {
  const result: TaskDraft = { draft: "", attachments: [], references: [] };
  let count = 0;
  for (const [index, block] of $getRoot().getChildren().entries()) {
    if (index) result.draft += "\n";
    for (const node of $isElementNode(block) ? block.getChildren() : [block]) {
      if (!(node instanceof TaskObjectNode)) {
        result.draft += node.getTextContent();
        continue;
      }
      if (!node.value) continue;
      const offset = result.draft.length + count++;
      if ("id" in node.value) result.attachments.push({ ...node.value, offset });
      else result.references.push({ ...node.value, offset });
    }
  }
  return result;
}
