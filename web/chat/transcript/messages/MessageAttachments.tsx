import { useContext, useState } from "react";
import { Box, Badge, Group } from "@mantine/core";
import type { Attachment, Reference } from "../../conversation/conversation-types.ts";
import { MessageReference } from "./quotes/MessageReference.tsx";
import { ImageThumbnail } from "../image-viewer/ImageThumbnail.tsx";
import { imageKey } from "../image-viewer/image-key.ts";
import { targetImageUrl } from "../image-viewer/target-image-url.ts";
import { PresentationContext } from "../presentation-context.ts";

/** Upload-library files of a user message: images as thumbnails that open the lightbox, other files (or hidden images) as a name badge. */
export function MessageAttachments({ attachments, references, messageId, showImages }: { attachments?: Attachment[]; references?: Reference[]; messageId: string; showImages: boolean }) {
  const context = useContext(PresentationContext);
  if (!attachments?.length && !references?.length) return null;
  const items = [...(attachments ?? []).map((item, index) => ({ ...item, index })), ...(references ?? [])];
  items.sort((a, b) => (a.offset ?? Infinity) - (b.offset ?? Infinity));
  return <Group className="pi-message-attachments" gap={4}>{items.map((item, position) => {
    if (!("image" in item)) return <MessageReference key={`reference-${position}`} reference={item} />;
    const { name, path, image, index } = item;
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
