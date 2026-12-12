import type { MarkdownTextPrimitiveProps } from "@assistant-ui/react-markdown";
import { HtmlSyntaxHighlighter } from "../html-preview/HtmlSyntaxHighlighter.tsx";
import { HtmlFileSyntaxHighlighter } from "../html-preview/HtmlFileSyntaxHighlighter.tsx";
import { MermaidSyntaxHighlighter } from "../mermaid/MermaidSyntaxHighlighter.tsx";

function HiddenCodeHeader() {
  return null;
}

const mermaidEntry = { CodeHeader: HiddenCodeHeader, SyntaxHighlighter: MermaidSyntaxHighlighter };
const htmlEntry = { CodeHeader: HiddenCodeHeader, SyntaxHighlighter: HtmlSyntaxHighlighter };

/** Language overrides passed to `@assistant-ui/react-markdown`'s `componentsByLanguage`. */
export const visualMarkdownLanguages: NonNullable<MarkdownTextPrimitiveProps["componentsByLanguage"]> = {
  mermaid: mermaidEntry,
  Mermaid: mermaidEntry,
  MERMAID: mermaidEntry,
  "html-preview": htmlEntry,
  "HTML-PREVIEW": htmlEntry,
  html: htmlEntry,
  Html: htmlEntry,
  HTML: htmlEntry,
};

const fileEntry = { CodeHeader: HiddenCodeHeader, SyntaxHighlighter: HtmlFileSyntaxHighlighter };
export const assistantMarkdownLanguages = {
  ...visualMarkdownLanguages,
  "html-preview-file": fileEntry,
  "HTML-PREVIEW-FILE": fileEntry,
};
