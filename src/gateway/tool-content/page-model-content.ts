import type { ImageContent } from "@earendil-works/pi-ai";

const TEXT_PAGE = 16_000;
export const MODEL_IMAGE_LIMIT = 8;
// Leave room for the text and JSON envelope in the default 2 MiB kernel callback window.
const IMAGE_BASE64_BYTES = 1024 * 1024;

export function pageModelContent(text: string, offset: number, candidates: Iterable<ImageContent>) {
  let totalChars = 0;
  let units = 0;
  let start = 0;
  let end: number | undefined;
  for (const point of text) {
    if (totalChars === offset) start = units;
    if (totalChars - offset === TEXT_PAGE) end = units;
    units += point.length;
    totalChars++;
  }
  const images: Pick<ImageContent, "type" | "mimeType" | "data">[] = [];
  let imageBytes = 0;
  let imagesOmitted = 0;
  if (offset === 0) for (const image of candidates) {
    if (images.length >= MODEL_IMAGE_LIMIT || imageBytes + image.data.length > IMAGE_BASE64_BYTES) imagesOmitted++;
    else {
      images.push({ type: "image", mimeType: image.mimeType, data: image.data });
      imageBytes += image.data.length;
    }
  }
  return {
    text: offset >= totalChars ? "" : text.slice(start, end),
    totalChars,
    ...(end === undefined ? {} : { nextOffset: offset + TEXT_PAGE }),
    ...(images.length ? { images } : {}),
    ...(imagesOmitted ? { imagesOmitted } : {}),
  };
}
