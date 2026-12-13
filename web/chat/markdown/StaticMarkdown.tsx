import "./markdown.css";
import ReactMarkdown, { type Options } from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeUrl } from "./safe-url.ts";
import { SafeLink } from "./SafeLink.tsx";
import { MarkdownCode } from "./MarkdownCode.tsx";
import { MarkdownPre } from "./MarkdownPre.tsx";
import { annotateVisualFences } from "./visual/annotate-visual-fences.ts";
export const plugins = [remarkGfm, annotateVisualFences];

export const components = { a: SafeLink, img: () => null, code: MarkdownCode, pre: MarkdownPre };

type StaticMarkdownProps = { text: string; className?: string; rehypePlugins?: Options["rehypePlugins"] };
export function StaticMarkdown({ text, className = "", rehypePlugins }: StaticMarkdownProps) {
  return <div className={`pi-markdown ${className}`}>
    <ReactMarkdown remarkPlugins={plugins} rehypePlugins={rehypePlugins} urlTransform={safeUrl} components={components}>{text}</ReactMarkdown>
  </div>;
}
