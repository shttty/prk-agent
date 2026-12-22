import type { TextMessagePartProps } from "@assistant-ui/react";
import { MarkdownPart } from "../MarkdownPart.tsx";
export function PeerTextPart({ status }: TextMessagePartProps) {
  return <MarkdownPart status={status} allowImages={false} />;
}
