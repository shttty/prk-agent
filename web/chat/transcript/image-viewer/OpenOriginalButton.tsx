import { Button } from "@mantine/core";
import { IconArrowUpRight } from "@tabler/icons-react";
import { openDataImage } from "./open-data-image.ts";

/** Open the current image in its own tab. */
export function OpenOriginalButton({ src }: { src: string | undefined }) {
  if (!src) return null;
  const icon = <IconArrowUpRight size={15} />;
  return src.startsWith("data:")
    ? <Button variant="subtle" color="gray" c="dimmed" fw={500} size="compact-sm" data-action="open-original-image" rightSection={icon} onClick={() => openDataImage(src)}>打开原图</Button>
    : <Button component="a" href={src} target="_blank" rel="noopener noreferrer" variant="subtle" color="gray" c="dimmed" fw={500} size="compact-sm" data-action="open-original-image" rightSection={icon}>打开原图</Button>;
}
