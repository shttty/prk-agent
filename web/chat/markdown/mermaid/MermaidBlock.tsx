import "../markdown.css";
import "../visual/visual-block.css";
import { useCallback, useEffect, useRef, useState, type ElementType, type MouseEvent } from "react";
import { HighlightedCode } from "../../code/HighlightedCode.tsx";
import { useVisualTheme } from "../visual/use-visual-theme.ts";
import { VisualBlockToolbar } from "../visual/VisualBlockToolbar.tsx";
import { MermaidLightbox } from "./MermaidLightbox.tsx";
import { renderMermaid, type MermaidRenderOutput } from "./render-mermaid.ts";

type MermaidBlockProps = {
  code: string;
  language?: string;
  fenceOpen?: boolean;
  Pre?: ElementType;
  Code?: ElementType;
};

type DiagramState = {
  code: string;
  themeKey: string;
  output: MermaidRenderOutput | null;
  error: string | null;
};

export function MermaidBlock({ code, language = "mermaid", fenceOpen = false, Pre = "pre", Code = "code" }: MermaidBlockProps) {
  const theme = useVisualTheme();
  const [showSource, setShowSource] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [diagram, setDiagram] = useState<DiagramState | null>(null);
  const expandRef = useRef<HTMLButtonElement | null>(null);
  const trimmed = code.trim();
  const shouldRender = !fenceOpen && trimmed.length > 0;

  useEffect(() => {
    if (!shouldRender) return undefined;
    const controller = new AbortController();
    void renderMermaid(code, theme, controller.signal).then(
      (output) => {
        if (!controller.signal.aborted) setDiagram({ code, themeKey: theme.key, output, error: null });
      },
      (reason: unknown) => {
        if (controller.signal.aborted) return;
        const message = reason instanceof Error ? reason.message : String(reason);
        setDiagram({ code, themeKey: theme.key, output: null, error: message.split("\n")[0] ?? "Syntax error" });
      },
    );
    return () => controller.abort();
  }, [shouldRender, code, theme]);

  const current = shouldRender && diagram?.code === code ? diagram : null;
  const output = current?.output ?? null;
  const error = current?.error ?? null;
  const showingDiagram = Boolean(output) && !showSource;
  const visualState = fenceOpen ? "streaming" : error ? "error" : output ? "ready" : shouldRender ? "rendering" : "streaming";

  const closeLightbox = useCallback(() => {
    setLightboxOpen(false);
    window.requestAnimationFrame(() => expandRef.current?.focus({ preventScroll: true }));
  }, []);

  const handleStageClick = useCallback((event: MouseEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest("a")) return;
    if (window.getSelection()?.isCollapsed === false) return;
    setLightboxOpen(true);
  }, []);

  return (
    <div
      className="pi-visual-block"
      data-visual-kind="mermaid"
      data-visual-mode={showingDiagram ? "preview" : "source"}
      data-visual-state={visualState}
      data-visual-theme={theme.scheme}
    >
      <VisualBlockToolbar
        language={language || "mermaid"}
        code={code}
        mode={showingDiagram ? "preview" : "source"}
        previewLabel="图表"
        canToggle={Boolean(output)}
        canExpand={showingDiagram}
        expandLabel="放大查看图表"
        errorNotice={error}
        onToggleMode={() => setShowSource((prev) => !prev)}
        onExpand={() => setLightboxOpen(true)}
        expandButtonRef={expandRef}
      />
      {showingDiagram && output ? (
        <div className="pi-mermaid-stage" data-mermaid-svg-id={output.id} onClick={handleStageClick} dangerouslySetInnerHTML={{ __html: output.svg }} />
      ) : (
        <Pre><HighlightedCode component={Code} className="language-mermaid">{code}</HighlightedCode></Pre>
      )}
      {lightboxOpen && output ? <MermaidLightbox svgId={output.id} svg={output.svg} close={closeLightbox} /> : null}
    </div>
  );
}
