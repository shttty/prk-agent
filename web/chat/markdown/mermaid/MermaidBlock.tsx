import { useTranslation } from "react-i18next";
import "../markdown.css";
import "../visual/visual-block.css";
import { useCallback, useEffect, useRef, useState, type ElementType, type KeyboardEvent, type MouseEvent } from "react";
import { HighlightedCode } from "../../code/HighlightedCode.tsx";
import { useVisualTheme } from "../visual/use-visual-theme.ts";
import { VisualBlockToolbar } from "../visual/VisualBlockToolbar.tsx";
import { VisualSource } from "../visual/VisualSource.tsx";
import { VisualCornerMenu } from "../visual/VisualCornerMenu.tsx";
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
  const { t } = useTranslation();
  const theme = useVisualTheme();
  const [showSource, setShowSource] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [diagram, setDiagram] = useState<DiagramState | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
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
    window.requestAnimationFrame(() => stageRef.current?.focus({ preventScroll: true }));
  }, []);

  const handleStageClick = useCallback((event: MouseEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest("a, .pi-visual-corner")) return;
    if (window.getSelection()?.isCollapsed === false) return;
    setLightboxOpen(true);
  }, []);

  const handleStageKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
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
      {showingDiagram && output ? (
        <div
          ref={stageRef}
          role="button"
          tabIndex={0}
          aria-label={t("markdown.mermaid.enlarge")}
          className="pi-visual-surface pi-mermaid-stage"
          data-mermaid-svg-id={output.id}
          onClick={handleStageClick}
          onKeyDown={handleStageKeyDown}
        >
          <div className="pi-mermaid-svg" dangerouslySetInnerHTML={{ __html: output.svg }} />
          <VisualCornerMenu code={code} onViewSource={() => setShowSource(true)} />
        </div>
      ) : (
        <VisualSource pending={fenceOpen} rendering={visualState === "rendering"} label={t("markdown.mermaid.pending")}>
          <VisualBlockToolbar
            language={language || "mermaid"}
            code={code}
            previewLabel={t("markdown.mermaid.preview")}
            canPreview={Boolean(output)}
            errorNotice={error}
            onShowPreview={() => setShowSource(false)}
          />
          <Pre><HighlightedCode component={Code} className="language-mermaid">{code}</HighlightedCode></Pre>
        </VisualSource>
      )}
      {lightboxOpen && output ? <MermaidLightbox svgId={output.id} svg={output.svg} close={closeLightbox} /> : null}
    </div>
  );
}
