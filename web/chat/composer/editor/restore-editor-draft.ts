import { $createParagraphNode, $generateNodesFromRawText, $getRoot, $isTextNode, $setSelection } from "lexical";
import { draftObjects } from "../../../workbench/store/drafts/draft-objects.ts";
import type { TaskDraft } from "../../../workbench/session-storage/session-storage-types.ts";
import { TaskObjectNode } from "./TaskObjectNode.tsx";

export function $restoreEditorDraft(draft: TaskDraft, cursor?: number, focus = false) {
  const paragraph = $createParagraphNode();
  $getRoot().clear().append(paragraph);
  let start = 0;
  for (const [index, object] of draftObjects(draft).entries()) {
    const at = object.offset === undefined ? draft.draft.length : Math.max(start, Math.min(object.offset - index, draft.draft.length));
    paragraph.append(...$generateNodesFromRawText(draft.draft.slice(start, at)), TaskObjectNode.create(object));
    start = at;
  }
  paragraph.append(...$generateNodesFromRawText(draft.draft.slice(start)));
  if (!focus) { $setSelection(null); return; }
  if (cursor !== undefined) {
    let remaining = cursor;
    for (const child of paragraph.getChildren()) {
      if ($isTextNode(child) && remaining <= child.getTextContentSize()) {
        child.select(remaining, remaining);
        return;
      }
      remaining -= child.getTextContentSize();
    }
  }
  paragraph.selectEnd();
}
