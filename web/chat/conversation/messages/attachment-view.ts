import type { Attachment } from "../conversation-types.ts";

// The raster types the target image route serves (`files/image`).
const IMAGE = /\.(?:png|jpe?g|gif|webp)$/iu;

export function attachmentView(path: string): Attachment {
  const name = path.slice(path.lastIndexOf("/") + 1);
  return { name, path, image: IMAGE.test(name) };
}
