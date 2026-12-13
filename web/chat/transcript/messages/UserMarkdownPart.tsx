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
  const nodes: ReactNode[] = [];
  let start = 0;
  const appendText = (end: number) => {
    if (start === end) return;
    const body = text.slice(start, end);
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
