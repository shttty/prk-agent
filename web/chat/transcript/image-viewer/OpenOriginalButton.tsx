import { useTranslation } from "react-i18next";
import { IconArrowUpRight } from "@tabler/icons-react";
import { cssClass } from "yet-another-react-lightbox";
import { openDataImage } from "./open-data-image.ts";

/** Open the current image in its own tab. */
export function OpenOriginalButton({ src }: { src: string | undefined }) {
  const { t } = useTranslation();
  if (!src) return null;
  const attributes = { className: cssClass("button"), title: t("transcript.original.title"), "aria-label": t("transcript.original.label"), "data-action": "open-original-image" };
  const icon = <IconArrowUpRight className={cssClass("icon")} aria-hidden />;
  return src.startsWith("data:")
    ? <button {...attributes} type="button" onClick={() => openDataImage(src)}>{icon}</button>
    : <a {...attributes} href={src} target="_blank" rel="noopener noreferrer">{icon}</a>;
}
