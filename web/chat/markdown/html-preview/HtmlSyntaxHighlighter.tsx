import type { SyntaxHighlighterProps } from "@assistant-ui/react-markdown";
import { HtmlPreviewBlock } from "./HtmlPreviewBlock.tsx";

export function HtmlSyntaxHighlighter({ node, components: { Pre, Code }, language, code }: SyntaxHighlighterProps) {
  const fenceOpen = node?.properties?.dataFenceOpen === "true";
  const lower = language.toLowerCase();
  const hasPreviewMeta = node?.properties?.dataHtmlPreview === "true";
  const autoPreview = lower === "html-preview" || hasPreviewMeta;
  const displayLanguage = hasPreviewMeta && lower === "html" ? "html preview" : (language || "html");
  return <HtmlPreviewBlock code={code} language={displayLanguage} autoPreview={autoPreview} fenceOpen={fenceOpen} Pre={Pre} Code={Code} />;
}
