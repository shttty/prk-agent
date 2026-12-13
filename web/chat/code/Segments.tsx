import { memo, type ReactNode } from "react";
import type { HighlightedLine } from "./code-types.ts";

type SegmentsProps = { segments?: HighlightedLine; text: string };

export const Segments = memo(function Segments({ segments, text }: SegmentsProps) {
  if (!segments?.length) return text;
  const parts: ReactNode[] = [];
  let offset = 0;
  for (const segment of segments) {
    if (Array.isArray(segment)) {
      const [part, cls] = segment;
      parts.push(cls ? <span key={offset} className={cls}>{part}</span> : part);
      offset += part.length;
    } else {
      const { from, to, color } = segment;
      if (from > offset) parts.push(text.slice(offset, from));
      parts.push(<span key={from} style={{ color }}>{text.slice(from, to)}</span>);
      offset = to;
    }
  }
  if (offset < text.length) parts.push(text.slice(offset));
  return parts;
});
