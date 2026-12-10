import "../markdown.css";
import "../visual/visual-block.css";
import { useCallback, useRef, useState, type ElementType } from "react";
import { HighlightedCode } from "../../code/HighlightedCode.tsx";
import { useVisualTheme } from "../visual/use-visual-theme.ts";
import { VisualBlockToolbar } from "../visual/VisualBlockToolbar.tsx";
import { VisualCornerMenu } from "../visual/VisualCornerMenu.tsx";
import { HtmlPreviewFrame } from "./HtmlPreviewFrame.tsx";
import { HtmlPreviewModal } from "./HtmlPreviewModal.tsx";

type HtmlPreviewBlockProps = {
  code: string;
  language?: string;
  autoPreview: boolean;
  fenceOpen?: boolean;
  Pre?: ElementType;
  Code?: ElementType;
};

export function HtmlPreviewBlock({
  code,
  language = "html",
  autoPreview,
  fenceOpen = false,
  Pre = "pre",
  Code = "code",
}: HtmlPreviewBlockProps) {
  const theme = useVisualTheme();
  const [manualMode, setManualMode] = useState<"preview" | "source" | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const hitRef = useRef<HTMLButtonElement | null>(null);
  const hasContent = code.trim().length > 0;
  const bareSvg = /^\s*<svg\b[\s\S]*<\/svg>\s*$/i.test(code);
  const canPreview = !fenceOpen && hasContent;
  const mode: "preview" | "source" = canPreview ? (manualMode ?? (autoPreview ? "preview" : "source")) : "source";
  const showingPreview = mode === "preview";
  const closeModal = useCallback(() => {
    setModalOpen(false);
    window.requestAnimationFrame(() => hitRef.current?.focus({ preventScroll: true }));
  }, []);

  return (
    <div
      className="pi-visual-block"
      data-visual-kind="html"
      data-visual-mode={mode}
      data-visual-state={fenceOpen ? "streaming" : "ready"}
      data-visual-theme={theme.scheme}
    >
      {showingPreview ? (
        <div className="pi-visual-surface pi-html-stage" data-bare-svg={bareSvg ? "true" : undefined}>
          <HtmlPreviewFrame code={code} theme={theme} />
          <button
            ref={hitRef}
            type="button"
            className="pi-html-preview-hit"
            data-action="expand-visual"
            aria-label="放大查看并交互 HTML 预览"
            onClick={() => setModalOpen(true)}
          />
          <VisualCornerMenu code={code} onViewSource={() => setManualMode("source")} />
        </div>
      ) : (
        <>
          <VisualBlockToolbar
            language={language}
            code={code}
            previewLabel="预览"
            canPreview={canPreview}
            onShowPreview={() => setManualMode("preview")}
          />
          <Pre><HighlightedCode component={Code} className="language-html">{code}</HighlightedCode></Pre>
        </>
      )}
      {modalOpen ? <HtmlPreviewModal code={code} theme={theme} onClose={closeModal} /> : null}
    </div>
  );
}
