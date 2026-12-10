import "../visual/visual-block.css";
import { Modal } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { useBackToClose } from "../../../design-system/overlay/use-back-to-close.ts";
import type { VisualThemeSnapshot } from "../visual/visual-theme-types.ts";
import { HtmlPreviewFrame } from "./HtmlPreviewFrame.tsx";

type HtmlPreviewModalProps = {
  code: string;
  theme: VisualThemeSnapshot;
  onClose: () => void;
};

/** Centered large glass modal that unlocks full interaction and scrolling for a sandboxed HTML preview. */
export function HtmlPreviewModal({ code, theme, onClose }: HtmlPreviewModalProps) {
  useBackToClose(true, onClose);
  const phone = useMediaQuery("(max-width: 48em)", false, { getInitialValueInEffect: false });
  return (
    <Modal
      id="html-preview-modal"
      opened
      onClose={onClose}
      centered
      size={phone ? "94vw" : "min(1120px, 90vw)"}
      padding={0}
      title="HTML 预览"
      classNames={{
        header: "pi-html-modal-header",
        title: "pi-html-modal-title",
        content: "pi-html-modal-content",
        body: "pi-html-modal-body",
      }}
      closeButtonProps={{ "aria-label": "关闭 HTML 预览", size: "sm" }}
    >
      <HtmlPreviewFrame code={code} theme={theme} interactive onEscape={onClose} />
    </Modal>
  );
}
