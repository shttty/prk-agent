import type { SyntaxHighlighterProps } from "@assistant-ui/react-markdown";
import { MermaidBlock } from "./MermaidBlock.tsx";

export function MermaidSyntaxHighlighter({ node, components: { Pre, Code }, language, code }: SyntaxHighlighterProps) {
  const fenceOpen = node?.properties?.dataFenceOpen === "true";
  return <MermaidBlock code={code} language={language || "mermaid"} fenceOpen={fenceOpen} Pre={Pre} Code={Code} />;
}
