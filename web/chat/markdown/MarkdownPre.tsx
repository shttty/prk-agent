import { isValidElement, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { HtmlPreviewBlock } from "./html-preview/HtmlPreviewBlock.tsx";
import { MermaidBlock } from "./mermaid/MermaidBlock.tsx";

type CodeChildProps = {
  className?: string;
  children?: ReactNode;
  "data-fence-open"?: string;
  "data-html-preview"?: string;
};

/** Intercepts mermaid and explicit html-preview fences inside `StaticMarkdown` while keeping normal `<pre>` unchanged. */
export function MarkdownPre({ children, ...rest }: ComponentPropsWithoutRef<"pre">) {
  if (isValidElement<CodeChildProps>(children)) {
    const { className, children: raw, "data-fence-open": openAttr, "data-html-preview": previewAttr } = children.props;
    const match = /(?:^|\s)language-([^\s]+)/.exec(className ?? "");
    const language = match?.[1] ?? "";
    const lower = language.toLowerCase();
    const code = typeof raw === "string" ? raw.replace(/\n$/, "") : "";
    const fenceOpen = openAttr === "true";
    if (lower === "mermaid") return <MermaidBlock code={code} language={language} fenceOpen={fenceOpen} />;
    if (lower === "html-preview" || (lower === "html" && previewAttr === "true")) {
      return <HtmlPreviewBlock code={code} language={previewAttr === "true" ? "html preview" : language} autoPreview fenceOpen={fenceOpen} />;
    }
  }
  return <pre {...rest}>{children}</pre>;
}
