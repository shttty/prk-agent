import { useTranslation } from "react-i18next";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import "yet-another-react-lightbox/plugins/counter.css";
import "./image-viewer.css";
import "./image-viewer-slide-types.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import type { LightboxProps, Slide } from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import Counter from "yet-another-react-lightbox/plugins/counter";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import { Loader, Text } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { useBackToClose } from "../../../design-system/overlay/use-back-to-close.ts";
import type { ImageItem } from "./image-item-types.ts";
import { imageOrigin } from "./image-origin.ts";
import { OpenOriginalButton } from "./OpenOriginalButton.tsx";

type ImageViewerProps = { items: readonly ImageItem[]; index: number; close: () => void; resolve: (item: ImageItem) => Promise<string | undefined> };

const PLUGINS = [Captions, Counter, Zoom];
// Default contain still caps the initial view at native size; explicit zoom can magnify small images.
const ZOOM = { scrollToZoom: true, maxZoomPixelRatio: 8, pinchZoomV4: true };
// The lightbox closes on any finger lifted from the backdrop, including one ending a pinch, so touch closes by pulling down.
const TOUCH_CONTROLLER = { closeOnPullDown: true };
const POINTER_CONTROLLER = { closeOnBackdropClick: true };
const NO_BUTTON = () => null;
const STYLES: LightboxProps["styles"] = {
  container: {
    "--yarl__container_background_color": "rgb(0 0 0 / 72%)",
    // Blur keeps the page recognisable behind the veil without its text competing with the floating controls.
    backdropFilter: "blur(8px)",
    "--yarl__navigation_button_padding": "20px 6px",
    "--yarl__counter_top": "var(--pi-image-viewer-inset-y)",
    "--yarl__counter_left": "var(--pi-image-viewer-inset-x)",
    "--yarl__counter_rtl_right": "var(--pi-image-viewer-inset-x)",
    "--yarl__counter_margin": "0",
    "--yarl__counter_padding": "16px",
  },
  // Keep the slide itself full-size for native backdrop clicks; inset its contents instead.
  slide: { paddingInline: "calc(var(--pi-image-viewer-inset-x) + 44px)", paddingBlock: "calc(var(--pi-image-viewer-inset-y) + 56px)" },
  toolbar: { top: "var(--pi-image-viewer-inset-y)", insetInlineEnd: "var(--pi-image-viewer-inset-x)" },
  navigationPrev: { insetInlineStart: "var(--pi-image-viewer-inset-x)" },
  navigationNext: { insetInlineEnd: "var(--pi-image-viewer-inset-x)" },
  captionsDescriptionContainer: {
    background: "transparent", pointerEvents: "none",
    insetInline: "var(--pi-image-viewer-inset-x)", bottom: "var(--pi-image-viewer-inset-y)",
  },
  captionsDescription: { fontSize: "var(--mantine-font-size-sm)", overflowWrap: "anywhere", textShadow: "0 1px 2px #000" },
};
// Phones swipe between images, so the arrows and their side gutters give way to the image.
const PHONE_STYLES: LightboxProps["styles"] = { ...STYLES, slide: { ...STYLES.slide, paddingInline: "var(--pi-image-viewer-inset-x)" } };

/** The conversation's images in a yet-another-react-lightbox; an image's bytes load when its slide becomes current. */
export function ImageViewer({ items, index, close, resolve }: ImageViewerProps) {
  const { t } = useTranslation();
  useBackToClose(true, close);
  const phone = useMediaQuery("(max-width: 48em)", false, { getInitialValueInEffect: false });
  const touch = useMediaQuery("(pointer: coarse)", false, { getInitialValueInEffect: false });
  const [current, setCurrent] = useState(index);
  // Resolved source per image key; "" marks one that failed to load.
  const [sources, setSources] = useState<Record<string, string>>({});
  const requested = useRef(new Set<string>());
  const item = items[current];
  useEffect(() => {
    if (!item || requested.current.has(item.key)) return;
    requested.current.add(item.key);
    void resolve(item).then((src) => src || "", () => "").then((src) => setSources((all) => ({ ...all, [item.key]: src })));
  }, [item, resolve]);
  const slides = useMemo<Slide[]>(() => items.map((entry) => {
    const src = sources[entry.key];
    const origin = imageOrigin(entry);
    const description = <span title={origin} data-image-source={entry.kind} style={{ pointerEvents: "auto" }}>{origin}</span>;
    return src ? { src, alt: entry.label, description } : {
      type: "pending", label: "path" in entry ? entry.path : entry.label, failed: entry.key in sources, description,
    };
  }), [items, sources]);
  if (!item) return null;
  return <Lightbox open close={close} slides={slides} index={current} plugins={PLUGINS} zoom={ZOOM} labels={{ Previous: t("transcript.viewer.previous"), Next: t("transcript.viewer.next"), Close: t("transcript.viewer.close"), "Zoom in": t("transcript.viewer.zoomIn"), "Zoom out": t("transcript.viewer.zoomOut"), Lightbox: t("transcript.viewer.preview"), Caption: t("transcript.viewer.caption") }} styles={phone ? PHONE_STYLES : STYLES}
    className="pi-image-viewer" portal={{ container: { id: "message-image-viewer" } }}
    // The carousel padding sizes the image; on phones it matches the 8px screen inset.
    carousel={{ finite: true, padding: phone ? 8 : 44 }} controller={touch ? TOUCH_CONTROLLER : POINTER_CONTROLLER}
    captions={{ descriptionMaxLines: 1 }} counter={{ container: { style: { pointerEvents: "none" } } }}
    toolbar={{ buttons: [<OpenOriginalButton key="open-original" src={sources[item.key]} />, "close"] }}
    on={{ view: ({ index: next }) => setCurrent(next) }}
    render={{ ...(phone ? { buttonPrev: NO_BUTTON, buttonNext: NO_BUTTON } : null), slide: ({ slide }) => slide.type === "pending"
      ? <Text c="white" data-image-status={slide.failed ? "error" : "loading"} role="status">
        {slide.failed ? t("transcript.viewer.failed", { label: slide.label }) : <Loader size="sm" color="white" aria-label={t("transcript.viewer.loading")} />}
      </Text> : undefined }} />;
}
