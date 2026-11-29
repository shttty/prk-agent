import "yet-another-react-lightbox/styles.css";
import "./image-viewer.css";
import "./image-viewer-slide-types.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import Inline from "yet-another-react-lightbox/plugins/inline";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import { Box, Flex, Loader, Modal, Text } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import type { ControllerRef, Slide } from "yet-another-react-lightbox";
import { useBackToClose } from "../../../design-system/overlay/use-back-to-close.ts";
import type { ImageItem } from "./image-item-types.ts";
import { imageOrigin } from "./image-origin.ts";
import { OpenOriginalButton } from "./OpenOriginalButton.tsx";

type ImageViewerProps = { items: readonly ImageItem[]; index: number; close: () => void; resolve: (item: ImageItem) => Promise<string | undefined> };

const LABELS = { Previous: "上一张", Next: "下一张", "Zoom in": "放大", "Zoom out": "缩小", Lightbox: "图片预览" };
const PLUGINS = [Inline, Zoom];
// Wheel zooms like the previous viewer; the ratio lets a small image grow past its natural size.
const ZOOM = { scrollToZoom: true, maxZoomPixelRatio: 8 };

/** The conversation's images in a yet-another-react-lightbox; an image's bytes load when its slide becomes current. */
export function ImageViewer({ items, index, close, resolve }: ImageViewerProps) {
  const mobile = useMediaQuery("(max-width: 48em)", false, { getInitialValueInEffect: false });
  useBackToClose(mobile, close);
  const controller = useRef<ControllerRef>(null);
  const [current, setCurrent] = useState(index);
  const [zoom, setZoom] = useState(1);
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
    return src ? { src, alt: entry.label } : { type: "pending", label: "path" in entry ? entry.path : entry.label, failed: entry.key in sources };
  }), [items, sources]);
  if (!item) return null;
  const origin = imageOrigin(item);
  return <Modal.Root opened onClose={close} centered fullScreen={mobile} size="min(90vw, 1200px)"
    radius="var(--pi-radius-lg)" returnFocus={false}
    styles={{ content: { display: "flex", flexDirection: "column" }, header: { gap: "var(--mantine-spacing-xs)" } }}
    onKeyDown={(event) => {
      // Arrows inside the stage are handled by the lightbox; ones from the header reach the modal.
      if (event.key === "ArrowLeft") controller.current?.prev();
      if (event.key === "ArrowRight") controller.current?.next();
    }}>
    <Modal.Overlay backgroundOpacity={0.45} data-action="dismiss-image-viewer" />
    <Modal.Content id="message-image-viewer">
      <Modal.Header>
        <Modal.Title flex={1} miw={0}>
          <Flex component="span" align="center" gap="xs">
            <Text component="span" size="sm" c="dimmed" flex="0 0 auto" aria-live="polite" data-image-index={current + 1} data-image-total={items.length}>第 {current + 1} / 共 {items.length} 张</Text>
            <Text component="span" size="xs" c="dimmed" truncate title={origin} data-image-source={item.kind}>{origin}</Text>
          </Flex>
        </Modal.Title>
        <OpenOriginalButton src={sources[item.key]} />
        <Modal.CloseButton aria-label="关闭图片预览" data-autofocus />
      </Modal.Header>
      <Modal.Body p={mobile ? 0 : "xs"} pt={0} flex={mobile ? 1 : undefined} mih={0} data-zoom={zoom}>
        <Box className="pi-image-viewer-stage" h={mobile ? "100%" : "min(76dvh, 960px)"} bdrs={mobile ? 0 : "var(--pi-radius-sm)"}>
          <Lightbox slides={slides} index={current} plugins={PLUGINS} zoom={ZOOM} labels={LABELS}
            carousel={{ finite: true }} controller={{ ref: controller, closeOnEscape: false }}
            on={{ view: ({ index: next }) => { setCurrent(next); setZoom(1); }, zoom: ({ zoom: level }) => setZoom(level) }}
            render={{ slide: ({ slide }) => slide.type === "pending"
              ? <Text c="dimmed" data-image-status={slide.failed ? "error" : "loading"} role="status">
                {slide.failed ? `无法显示：${slide.label}` : <Loader size="sm" color="gray" aria-label="正在加载图片" />}
              </Text> : undefined }} />
        </Box>
      </Modal.Body>
    </Modal.Content>
  </Modal.Root>;
}
