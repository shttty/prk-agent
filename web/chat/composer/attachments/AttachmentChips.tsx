import { Group } from "@mantine/core";
import { Badge } from "@mantine/core";
import { ActionIcon } from "@mantine/core";
import { Progress } from "@mantine/core";
import type { StoredAttachment } from "../composer-types.ts";
import { IconX } from "@tabler/icons-react";
type AttachmentChipsProps = { attachments: readonly StoredAttachment[]; onRemove: (id: string) => void };

/** One chip per composer file: a progress bar until the target stored it, then just its name. */
export function AttachmentChips({ attachments, onRemove }: AttachmentChipsProps) {
  if (!attachments.length) return null;
  return <Group component="span" className="pi-attachment-list" gap={4}>{attachments.map(({ id, name, size, loaded, path, error }) => {
    const state = error !== undefined ? "failed" : path === undefined ? "uploading" : "uploaded";
    return <Badge component="span" key={id} variant="light" tt="none" color={state === "failed" ? "red" : "gray"} data-attachment-state={state} title={error ?? path ?? name}
      rightSection={<Group component="span" gap={4} wrap="nowrap">
        {state === "uploading" ? <Progress value={size ? (loaded / size) * 100 : 0} w={48} size="sm" radius="xl" aria-label={`上传 ${name}`} /> : null}
        <ActionIcon size="xs" variant="subtle" color="gray" data-action="remove-attachment" onClick={() => onRemove(id)} aria-label={`移除附件 ${name}`} title="移除附件"><IconX size={11} /></ActionIcon>
      </Group>}>{name}</Badge>;
  })}</Group>;
}
