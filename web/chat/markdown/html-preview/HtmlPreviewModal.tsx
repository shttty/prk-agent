import "../visual/visual-block.css";
import { Modal } from "@mantine/core";
import { useBackToClose } from "../../../design-system/overlay/use-back-to-close.ts";
import type { VisualThemeSnapshot } from "../visual/visual-theme-types.ts";
import { HtmlPreviewFrame } from "./HtmlPreviewFrame.tsx";

type HtmlPreviewModalProps = {
  code: string;
  theme: VisualThemeSnapshot;
  onClose: () => void;
};

export function HtmlPreviewModal({ code, theme, onClose }: HtmlPreviewModalProps) {
  useBackToClose(true, onClose);
  return (
    <Modal
      id="html-preview-modal"
      opened
      onClose={onClose}
      fullScreen
      padding={0}
      title="HTML 预览"
      classNames={{ header: "pi-html-modal-header", content: "pi-html-modal-content", body: "pi-html-modal-body" }}
      closeButtonProps={{ "aria-label": "关闭 HTML 预览" }}
    >
      <HtmlPreviewFrame code={code} theme={theme} fullscreen />
    </Modal>
  );
}
