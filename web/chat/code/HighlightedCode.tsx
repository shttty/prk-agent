import "./code.css";
import { Fragment, useCallback, useContext, type ElementType, type ReactNode } from "react";
import { MarkdownRunning } from "../markdown/visual/markdown-running.ts";
import { useHighlightedLines } from "./use-highlighted-lines.ts";
import { Segments } from "./Segments.tsx";
type HighlightedCodeProps = { children?: ReactNode; className?: string; component?: ElementType };

/** Markdown keeps its original pre/code structure and literal text, without tool gutters or folding. */
export function HighlightedCode({ children, className = "", component: Code = "code" }: HighlightedCodeProps) {
  const language = /(?:^|\s)language-([^\s]+)/.exec(className)?.[1];
  const code = typeof children === "string" ? children : "";
  const running = useContext(MarkdownRunning);
  const { lines, style } = useHighlightedLines(code, language ? { name: language } : null, true, running);
  const background = style?.backgroundColor;
  // Markdown owns the scrollable pre, including its padding beyond the inline code element.
  const paint = useCallback((node: HTMLElement | null) => {
    const pre = node?.parentElement;
    if (!background || pre?.tagName !== "PRE") return;
    pre.style.backgroundColor = background;
    return () => { pre.style.removeProperty("background-color"); };
  }, [background]);
  return <Code ref={background ? paint : undefined} className={className} style={style}>
    {lines ? code.split("\n").map((text, index) => <Fragment key={index}>
      {index > 0 ? "\n" : ""}<Segments segments={lines[index]} text={text} />
    </Fragment>) : children}
  </Code>;
}
