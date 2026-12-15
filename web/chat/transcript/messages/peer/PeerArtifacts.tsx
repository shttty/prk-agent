import { useTranslation } from "react-i18next";
import { useContext } from "react";
import { PresentationContext } from "../../presentation-context.ts";
import { ImageThumbnail } from "../../image-viewer/ImageThumbnail.tsx";
import { imageKey } from "../../image-viewer/image-key.ts";
/** Result artifact paths; image paths open the transcript lightbox from the session's target, others are text. */
export function PeerArtifacts({ artifacts, messageId }: { artifacts: { path: string; image: boolean }[]; messageId: string }) {
  const { t } = useTranslation();
  const showImages = useContext(PresentationContext)?.showImages !== false;
  return <ul className="pi-peer-artifacts" aria-label={t("transcript.artifacts.label")}>
    {artifacts.map(({ path, image }, index) => <li key={index}>
      {image && showImages
        ? <ImageThumbnail className="pi-peer-artifact" imageId={imageKey("artifact", messageId, index)} label={path} title={path}>{path}</ImageThumbnail>
        : <span className="pi-peer-artifact">{path}</span>}
    </li>)}
  </ul>;
}
