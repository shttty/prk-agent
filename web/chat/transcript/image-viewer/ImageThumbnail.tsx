import { useTranslation } from "react-i18next";
import { useContext } from "react";
import type { ReactNode } from "react";
import { ImageViewerContext } from "./image-viewer-context.ts";

type ImageThumbnailProps = { imageId: string; className?: string; label: string; title?: string; children: ReactNode };

export function ImageThumbnail({ imageId, className = "", label, title, children }: ImageThumbnailProps) {
  const { t } = useTranslation();
  const open = useContext(ImageViewerContext);
  return <button type="button" className={`pi-image-button ${className}`} data-action="view-message-image" aria-label={t("transcript.thumbnail.view", { label })} title={title}
    onClick={(event) => open?.(imageId, event.currentTarget)}>{children}</button>;
}
