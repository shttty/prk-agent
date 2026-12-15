import { useTranslation } from "react-i18next";
import { useContext } from "react";
import { isPayload } from "../../../payload/is-payload.ts";
import type { Payload } from "../../../payload/is-payload.ts";
import { ImageThumbnail } from "../../image-viewer/ImageThumbnail.tsx";
import { imageKey } from "../../image-viewer/image-key.ts";
import { PresentationContext } from "../../presentation-context.ts";

import { resultImageSource } from "./result-image-source.ts";

/** The result's own ImageContent parts, shown under the text they accompany; honours the 显示图片 setting like message images. */
export function ResultImages({ toolCallId, result }: { toolCallId: string; result: Payload | undefined }) {
  const { t } = useTranslation();
  const context = useContext(PresentationContext);
  const images = Array.isArray(result?.content)
    ? result.content.filter(isPayload).filter(({ type }) => type === "image").flatMap((part, index) => {
      const src = resultImageSource(part);
      return src ? [{ src, mimeType: typeof part.mimeType === "string" ? part.mimeType : undefined, index }] : [];
    })
    : [];
  if (!images.length || context?.showImages === false) return null;
  return <div className="pi-io-images" data-kind="result-images" data-count={images.length}>
    {images.map(({ src, mimeType, index }) => <ImageThumbnail key={index} imageId={imageKey("tool", toolCallId, index)} label={t("toolCalls.images.label", { index: index + 1 })}>
      <img src={src} alt={t("toolCalls.images.alt", { index: index + 1 })} data-mime-type={mimeType} />
    </ImageThumbnail>)}
  </div>;
}
