import { useTranslation } from "react-i18next";
import "../markdown.css";
import "../visual/visual-block.css";
import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ElementType,
  type MouseEvent,
  type PointerEvent,
  type SyntheticEvent,
} from "react";
import { CloseButton } from "@mantine/core";
import { useBackToClose } from "../../../design-system/overlay/use-back-to-close.ts";
import { HighlightedCode } from "../../code/HighlightedCode.tsx";
import { useVisualTheme } from "../visual/use-visual-theme.ts";
import { VisualBlockToolbar } from "../visual/VisualBlockToolbar.tsx";
import { VisualSource } from "../visual/VisualSource.tsx";
import { VisualCornerMenu } from "../visual/VisualCornerMenu.tsx";
import { HtmlPreviewFrame } from "./HtmlPreviewFrame.tsx";
import { HTML_PREVIEW_DEFAULT_HEIGHT } from "./html-preview-constants.ts";

type HtmlPreviewBlockProps = {
  code: string;
  language?: string;
  autoPreview: boolean;
  fenceOpen?: boolean;
  Pre?: ElementType;
  Code?: ElementType;
};

/** Renders a sandboxed HTML block whose single `<iframe>` promotes in-place via native `<dialog>.showModal()`. */
export function HtmlPreviewBlock({
  code,
  language = "html",
  autoPreview,
  fenceOpen = false,
  Pre = "pre",
  Code = "code",
}: HtmlPreviewBlockProps) {
  const { t } = useTranslation();
  const theme = useVisualTheme();
  const titleId = useId();
  const [hasPreviewed, setHasPreviewed] = useState(false);
  const [manualMode, setManualMode] = useState<"preview" | "source" | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [inlineHeight, setInlineHeight] = useState(HTML_PREVIEW_DEFAULT_HEIGHT);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const hitRef = useRef<HTMLButtonElement | null>(null);
  const backdropPressRef = useRef(false);

  const hasContent = code.trim().length > 0;
  const bareSvg = /^\s*<svg\b[\s\S]*<\/svg>\s*$/i.test(code);
  const canPreview = !fenceOpen && hasContent;
  const mode: "preview" | "source" = canPreview ? (manualMode ?? (autoPreview ? "preview" : "source")) : "source";
  const showingPreview = mode === "preview";
  const keepPreviewMounted = canPreview && (autoPreview || hasPreviewed || showingPreview);

  const openModal = useCallback(() => {
    setModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    window.requestAnimationFrame(() => hitRef.current?.focus({ preventScroll: true }));
  }, []);

  const showPreview = useCallback(() => {
    setHasPreviewed(true);
    setManualMode("preview");
  }, []);

  const handleInlineHeightChange = useCallback((next: number) => {
    setInlineHeight((current) => current === next ? current : next);
  }, []);

  useBackToClose(modalOpen, closeModal);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen && showingPreview) {
      if (!dialog.open && dialog.isConnected) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [modalOpen, showingPreview]);

  const handleDialogCancel = useCallback((event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    closeModal();
  }, [closeModal]);

  const handleDialogClose = useCallback(() => {
    setModalOpen(false);
  }, []);

  const handleDialogPointerDown = useCallback((event: PointerEvent<HTMLDialogElement>) => {
    backdropPressRef.current = event.target === event.currentTarget;
  }, []);

  const handleDialogClick = useCallback((event: MouseEvent<HTMLDialogElement>) => {
    if (backdropPressRef.current && event.target === event.currentTarget) closeModal();
    backdropPressRef.current = false;
  }, [closeModal]);

  return (
    <div
      className="pi-visual-block"
      data-visual-kind="html"
      data-visual-mode={mode}
      data-visual-state={fenceOpen ? "streaming" : "ready"}
      data-visual-theme={theme.scheme}
    >
      {keepPreviewMounted ? (
        <div
          className="pi-visual-surface pi-html-stage"
          data-bare-svg={bareSvg ? "true" : undefined}
          data-modal-open={modalOpen ? "true" : undefined}
          hidden={!showingPreview}
          style={modalOpen ? { minHeight: inlineHeight } : undefined}
        >
          <dialog
            ref={dialogRef}
            className="pi-html-dialog"
            aria-labelledby={titleId}
            onCancel={handleDialogCancel}
            onClose={handleDialogClose}
            onPointerDown={handleDialogPointerDown}
            onClick={handleDialogClick}
          >
            <div className="pi-html-dialog-shell">
              <div className="pi-html-dialog-header">
                <span id={titleId} className="pi-html-dialog-title">{t("markdown.html.title")}</span>
                <CloseButton
                  size="sm"
                  data-action="close-html-modal"
                  aria-label={t("markdown.html.close")}
                  onClick={closeModal}
                />
              </div>
              <div className="pi-html-dialog-body">
                <HtmlPreviewFrame
                  code={code}
                  theme={theme}
                  modalOpen={modalOpen}
                  visible={showingPreview}
                  inlineHeight={inlineHeight}
                  onInlineHeightChange={handleInlineHeightChange}
                  onEscape={closeModal}
                />
              </div>
            </div>
          </dialog>
          {!modalOpen ? (
            <>
              <button
                ref={hitRef}
                type="button"
                className="pi-html-preview-hit"
                data-action="expand-visual"
                aria-label={t("markdown.html.enlarge")}
                onClick={openModal}
              />
              <VisualCornerMenu code={code} onViewSource={() => setManualMode("source")} />
            </>
          ) : null}
        </div>
      ) : null}
      {!showingPreview ? (
        <VisualSource pending={autoPreview && fenceOpen} label={t("markdown.html.pending")}>
          <VisualBlockToolbar
            language={language}
            code={code}
            previewLabel={t("markdown.html.preview")}
            canPreview={canPreview}
            onShowPreview={showPreview}
          />
          <Pre><HighlightedCode component={Code} className="language-html">{code}</HighlightedCode></Pre>
        </VisualSource>
      ) : null}
    </div>
  );
}
