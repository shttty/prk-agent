import { renderToString } from "katex";
import "katex/dist/katex.min.css";
import type { ComponentProps } from "react";
import type { ExtraProps } from "react-markdown";

type FormulaSpanProps = ComponentProps<"span"> & ExtraProps;
export function FormulaSpan({ node, children, ...props }: FormulaSpanProps) {
  const mode = node?.properties.dataFormula;
  if (!mode || typeof children !== "string") return <span {...props}>{children}</span>;
  const tex = mode === "inline" && children.startsWith("$") ? children.slice(1, -1) : children.slice(2, -2);
  if (!tex.trim()) return <span {...props}>{children}</span>;
  try {
    const html = renderToString(tex, { displayMode: mode === "display", trust: false });
    return <span {...props} data-tex-source={children} dangerouslySetInnerHTML={{ __html: html }} />;
  } catch {
    return <span {...props}>{children}</span>;
  }
}
