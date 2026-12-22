import { useLayoutEffect, useRef } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { TaskObjectNode } from "./TaskObjectNode.tsx";
import { $getNodeByKey, $getSelection, $isRangeSelection, $isTextNode, type NodeKey } from "lexical";

/** This break belongs to the chip's decoration, not to the editable paragraph or its history. */
export function AttachmentBreak({ nodeKey }: { nodeKey: NodeKey }) {
  const [editor] = useLexicalComposerContext();
  const ref = useRef<HTMLBRElement>(null);
  useLayoutEffect(() => {
    const lineBreak = ref.current;
    const chip = lineBreak?.previousElementSibling;
    const root = editor.getRootElement();
    const host = editor.getElementByKey(nodeKey);
    const paragraph = host?.parentElement;
    if (!lineBreak || !chip || !root || !host || !paragraph) return;
    const layout = () => editor.read("latest", () => {
      const node = $getNodeByKey(nodeKey);
      if (!node) return;
      let next = node.getNextSibling();
      while (next instanceof TaskObjectNode && next.railOnly) next = next.getNextSibling();
      // Keep the break when typing begins, but let adjacent objects and explicit newlines lay out normally.
      if (next && !$isTextNode(next)) {
        if (!lineBreak.hidden) lineBreak.hidden = true;
        return;
      }
      const line = paragraph.getBoundingClientRect();
      // Skip empty fragments at soft wraps. The chip's inline fragment includes its trailing margin.
      const end = Array.from(host.getClientRects()).find((rect) => rect.width > 0);
      if (!end) return;
      const remaining = getComputedStyle(paragraph).direction === "rtl" ? end.left - line.left : line.right - end.right;
      // Only the opening run of uploads gets its own row on phones. Inline edits keep their reading order.
      const leading = matchMedia("(max-width: 700px)").matches && node.getParentOrThrow().getIndexWithinParent() === 0 &&
        [node, ...node.getPreviousSiblings()].every((item) => item instanceof TaskObjectNode && (item.railOnly || (item.value && "id" in item.value)));
      const fits = !leading && remaining >= line.width / 4;
      if (lineBreak.hidden !== fits) lineBreak.hidden = fits;
      if (next || root.scrollHeight <= root.clientHeight) return;
      // The decorator mounts after Lexical has already scrolled the pre-layout caret into view.
      const selection = $getSelection();
      if (!selection || ($isRangeSelection(selection) && selection.isCollapsed() &&
        selection.anchor.key === node.getParentOrThrow().getKey() && selection.anchor.offset === node.getIndexWithinParent() + 1)) {
        paragraph.scrollIntoView({ block: "end", inline: "nearest" });
      }
    });
    layout();
    const resize = new ResizeObserver(layout);
    resize.observe(chip);
    resize.observe(paragraph);
    resize.observe(root);
    const unregister = editor.registerUpdateListener(({ dirtyElements, dirtyLeaves }) => {
      if (dirtyElements.size || dirtyLeaves.size) layout();
    });
    return () => { resize.disconnect(); unregister(); };
  }, [editor, nodeKey]);
  return <br ref={ref} hidden aria-hidden="true" />;
}
