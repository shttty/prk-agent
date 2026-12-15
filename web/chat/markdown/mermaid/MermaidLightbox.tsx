import { useTranslation } from "react-i18next";
import "yet-another-react-lightbox/styles.css";
import "../../transcript/image-viewer/image-viewer.css";
import "../visual/visual-block.css";
import "./mermaid-slide-types.ts";
import { useMemo } from "react";
import Lightbox, { type LightboxProps, type Slide } from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import { useMediaQuery } from "@mantine/hooks";
import { useBackToClose } from "../../../design-system/overlay/use-back-to-close.ts";

type MermaidLightboxProps = {
  svgId: string;
  svg: string;
  close: () => void;
};

const PLUGINS = [Zoom];
const ZOOM = { supports: ["mermaid"] as const, maxZoom: 8, scrollToZoom: true, pinchZoomV4: true };
const TOUCH_CONTROLLER = { closeOnPullDown: true };
const POINTER_CONTROLLER = { closeOnBackdropClick: true };
const NO_BUTTON = () => null;
const STYLES: LightboxProps["styles"] = {
  container: {
    "--yarl__container_background_color": "rgb(0 0 0 / 72%)",
    backdropFilter: "blur(8px)",
  },
  slide: {
    paddingInline: "calc(var(--pi-image-viewer-inset-x) + 16px)",
    paddingBlock: "calc(var(--pi-image-viewer-inset-y) + 56px)",
  },
  toolbar: { top: "var(--pi-image-viewer-inset-y)", insetInlineEnd: "var(--pi-image-viewer-inset-x)" },
};
const PHONE_STYLES: LightboxProps["styles"] = {
  ...STYLES,
  slide: { paddingInline: "var(--pi-image-viewer-inset-x)", paddingBlock: "calc(var(--pi-image-viewer-inset-y) + 48px)" },
};

function parseSvgSize(svg: string): { width: number; height: number } {
  const viewBox = /\bviewBox=["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(svg);
  if (viewBox) {
    const width = Number(viewBox[1]);
    const height = Number(viewBox[2]);
    if (Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0) return { width, height };
  }
  const widthMatch = /\bwidth=["']([\d.]+)(?:px)?["']/i.exec(svg);
  const heightMatch = /\bheight=["']([\d.]+)(?:px)?["']/i.exec(svg);
  const width = widthMatch ? Number(widthMatch[1]) : 0;
  const height = heightMatch ? Number(heightMatch[1]) : 0;
  if (Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0) return { width, height };
  return { width: 800, height: 480 };
}

/** Fullscreen zoomable lightbox for an inline sanitized Mermaid SVG, matching PRK's ImageViewer experience. */
export function MermaidLightbox({ svgId, svg, close }: MermaidLightboxProps) {
  const { t } = useTranslation();
  useBackToClose(true, close);
  const phone = useMediaQuery("(max-width: 48em)", false, { getInitialValueInEffect: false });
  const touch = useMediaQuery("(pointer: coarse)", false, { getInitialValueInEffect: false });
  const slides = useMemo<Slide[]>(() => {
    const { width, height } = parseSvgSize(svg);
    return [{ type: "mermaid", svg: svg.replaceAll(svgId, `${svgId}-zoom`), width, height }];
  }, [svg, svgId]);
  return (
    <Lightbox
      open
      close={close}
      slides={slides}
      index={0}
      plugins={PLUGINS}
      zoom={ZOOM}
      labels={{ Close: t("markdown.chart.close"), "Zoom in": t("markdown.chart.zoomIn"), "Zoom out": t("markdown.chart.zoomOut"), Lightbox: t("markdown.chart.preview") }}
      styles={phone ? PHONE_STYLES : STYLES}
      className="pi-image-viewer"
      portal={{ container: { id: "mermaid-diagram-viewer" } }}
      carousel={{ finite: true, padding: phone ? 8 : 32 }}
      controller={touch ? TOUCH_CONTROLLER : POINTER_CONTROLLER}
      toolbar={{ buttons: ["close"] }}
      render={{
        buttonPrev: NO_BUTTON,
        buttonNext: NO_BUTTON,
        slide: ({ slide, rect }) => {
          if (slide.type !== "mermaid") return undefined;
          const pad = phone ? 22 : 42;
          const availWidth = Math.max(160, rect.width - pad);
          const availHeight = Math.max(120, rect.height - pad);
          const scale = Math.min(availWidth / slide.width, availHeight / slide.height, 2);
          const frameWidth = Math.max(120, Math.round(slide.width * scale));
          const frameHeight = Math.max(80, Math.round(slide.height * scale));
          return (
            <div className="pi-mermaid-lightbox-sheet">
              <div
                className="pi-mermaid-lightbox-canvas"
                style={{ width: frameWidth, height: frameHeight }}
                dangerouslySetInnerHTML={{ __html: slide.svg }}
              />
            </div>
          );
        },
      }}
    />
  );
}
