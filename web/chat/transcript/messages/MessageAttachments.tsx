import { useContext, useState } from "react";
import { Box, Badge, Group } from "@mantine/core";
import type { Attachment } from "../../conversation/conversation-types.ts";
import { ImageThumbnail } from "../image-viewer/ImageThumbnail.tsx";
import { imageKey } from "../image-viewer/image-key.ts";
import { targetImageUrl } from "../image-viewer/target-image-url.ts";
import { PresentationContext } from "../presentation-context.ts";

/** Upload-library files of a user message: images as thumbnails that open the lightbox, other files (or hidden images) as a name badge. */
export function MessageAttachments({ attachments, messageId, showImages }: { attachments: Attachment[] | undefined; messageId: string; showImages: boolean }) {
  const context = useContext(PresentationContext);
  if (!attachments?.length) return null;
  return <Group className="pi-message-attachments" gap={4}>{attachments.map(({ name, path, image }, index) => {
    const url = image && showImages && context?.sessionId && context.target ? targetImageUrl(context.actions.api, context.sessionId, context.target, path) : undefined;
    return <Box key={`${path}-${index}`} className="pi-message-attachment" data-attachment-path={path}>
      {url ? <AttachmentImage imageId={imageKey("attachment", messageId, index)} url={url} name={name} path={path} />
        : <Badge variant="light" color="gray" tt="none" title={path} data-attachment-badge>{name}</Badge>}
    </Box>;
  })}</Group>;
}

function AttachmentImage({ imageId, url, name, path }: { imageId: string; url: string; name: string; path: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Badge variant="light" color="gray" tt="none" title={path} data-attachment-badge data-image-status="error">{name}</Badge>;
  return <ImageThumbnail imageId={imageId} label={name} title={path}>
    <img src={url} alt={name} loading="lazy" decoding="async" onError={() => setFailed(true)} />
  </ImageThumbnail>;
}
