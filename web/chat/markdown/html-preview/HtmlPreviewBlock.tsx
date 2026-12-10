import "../markdown.css";
import "../visual/visual-block.css";
import { useCallback, useRef, useState, type ElementType } from "react";
import { HighlightedCode } from "../../code/HighlightedCode.tsx";
import { useVisualTheme } from "../visual/use-visual-theme.ts";
import { VisualBlockToolbar } from "../visual/VisualBlockToolbar.tsx";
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
  const expandRef = useRef<HTMLButtonElement | null>(null);
  const hasContent = code.trim().length > 0;
  const canPreview = !fenceOpen && hasContent;
  const mode: "preview" | "source" = canPreview ? (manualMode ?? (autoPreview ? "preview" : "source")) : "source";
  const showingPreview = mode === "preview";

  const closeModal = useCallback(() => {
    setModalOpen(false);
    window.requestAnimationFrame(() => expandRef.current?.focus({ preventScroll: true }));
  }, []);

  return (
    <div
      className="pi-visual-block"
      data-visual-kind="html"
      data-visual-mode={mode}
      data-visual-state={fenceOpen ? "streaming" : "ready"}
      data-visual-theme={theme.scheme}
    >
      <VisualBlockToolbar
        language={language}
        code={code}
        mode={mode}
        previewLabel="预览"
        canToggle={canPreview}
        canExpand={showingPreview}
        expandLabel="全屏查看 HTML 预览"
        onToggleMode={() => setManualMode(showingPreview ? "source" : "preview")}
        onExpand={() => setModalOpen(true)}
        expandButtonRef={expandRef}
      />
      {showingPreview ? (
        <div className="pi-html-stage">
          <HtmlPreviewFrame code={code} theme={theme} />
        </div>
      ) : (
        <Pre><HighlightedCode component={Code} className="language-html">{code}</HighlightedCode></Pre>
      )}
      {modalOpen ? <HtmlPreviewModal code={code} theme={theme} onClose={closeModal} /> : null}
    </div>
  );
}
