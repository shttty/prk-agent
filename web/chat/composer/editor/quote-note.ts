import { $generateNodesFromRawText, $getNodeByKey, type NodeKey } from "lexical";
import { quoteSource, type QuoteReference } from "../../references/quote-source.ts";
import { TaskObjectNode } from "./TaskObjectNode.tsx";

/** Only the confirmed prefix directly after this object is editable as a comment. */
export function $quoteNote(key: NodeKey, value: QuoteReference, replacement?: string) {
  const source = value[quoteSource];
  if (!source) return undefined;
  const node = $getNodeByKey(key);
  if (!(node instanceof TaskObjectNode)) return undefined;
  const note = source.note ?? "";
  let count = 0;
  let adjacent = "";
  for (let next = node.getNextSibling(); adjacent.length < note.length && next && !(next instanceof TaskObjectNode); next = next.getNextSibling()) {
    adjacent += next.getTextContent();
    count++;
  }
  if (!adjacent.startsWith(note)) return undefined;
  if (replacement !== undefined && replacement !== note) {
    node.getParentOrThrow().splice(node.getIndexWithinParent() + 1, count, $generateNodesFromRawText(replacement + adjacent.slice(note.length)));
  }
  return note;
}
