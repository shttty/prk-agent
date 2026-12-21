import { useContext, type ReactNode } from "react";
import type { TextMessagePartProps } from "@assistant-ui/react";
import { MarkdownPart } from "./MarkdownPart.tsx";
import { FoldedContent } from "./FoldedContent.tsx";
import { MessageAttachments } from "./MessageAttachments.tsx";
import { TurnContext } from "../turns/turn-context.ts";

export function UserMarkdownPart({ text, status }: TextMessagePartProps) {
  const message = useContext(TurnContext);
  const { attachments = [], references = [] } = message?.metadata.custom ?? {};
  if (!message || (!attachments.length && !references.length)) {
    return <FoldedContent revision={text}><MarkdownPart status={status} allowImages={false} /></FoldedContent>;
  }

  // Keep the gallery index from before the merge. Draft offsets count one unit for each earlier object.
  const items = [...references, ...attachments.map((item, index) => ({ ...item, index }))];
  items.sort((a, b) => (a.offset ?? Infinity) - (b.offset ?? Infinity));
  const groups = Map.groupBy(items, ({ offset }, index) => offset === undefined ? text.length : offset - index);
  const quotes = references.filter((item) => item.type === "message" && item.text);
  const nodes: ReactNode[] = [];
  let start = 0;
  const appendText = (end: number) => {
    if (start === end) return;
    let body = text.slice(start, end);
    const previous = groups.get(start)?.at(-1);
    if (previous && "type" in previous && previous.type === "message" && previous.text && (start === 0 || quotes.length > 1)) {
      // Adjacent unannotated quotes share a position. The final one owns the following comment.
      const number = quotes.findIndex((item) => item.offset === previous.offset) + 1;
      const marker = quotes.length > 1 ? `> [Quote ${number}] ` : "> ";
      const block = body.startsWith("\n\n") ? body.slice(2) : body;
      if (block.startsWith(marker)) {
        // Limit hard breaks to the initial quoted lines, leaving the divider and main Markdown untouched.
        body = block.replace(/^> [^\n]*(?:\n> [^\n]*)*/u, (comment) =>
          "> " + comment.slice(marker.length).replaceAll("\n> ", "  \n> "));
      }
    }
    nodes.push(<FoldedContent key={`text-${start}`} revision={body}>
      <MarkdownPart status={status} allowImages={false} preprocess={() => body} />
    </FoldedContent>);
    start = end;
  };
  for (const [offset, group] of groups) {
    appendText(offset);
    nodes.push(<MessageAttachments key={`objects-${offset}`} messageId={message.id} items={group} />);
  }
  appendText(text.length);
  return nodes;
}
