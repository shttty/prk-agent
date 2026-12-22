import { useTranslation } from "react-i18next";
import { useContext, useState } from "react";
import { ActionIcon, Group, Progress, Stack, Text, UnstyledButton } from "@mantine/core";
import { IconFileText, IconRefresh, IconX } from "@tabler/icons-react";
import { Modal } from "../../../design-system/overlay/Modal.tsx";
import { formatBytes } from "../../../monitor/readings/format-bytes.ts";
import { PresentationContext } from "../../transcript/presentation-context.ts";
import { attachmentView } from "../../conversation/messages/attachment-view.ts";
import { targetImageUrl } from "../../transcript/image-viewer/target-image-url.ts";
import type { StoredAttachment } from "../composer-types.ts";
import "./attachments.css";

type AttachmentChipsProps = { attachments: readonly StoredAttachment[]; onRemove: (id: string) => void; onReplace?: (id: string) => void };

export function AttachmentChips({ attachments, ...actions }: AttachmentChipsProps) {
  if (!attachments.length) return null;
  return <Group component="span" className="pi-attachment-list" gap={6}>
    {attachments.map((item) => <AttachmentChip key={item.id} item={item} {...actions} />)}
  </Group>;
}

function AttachmentChip({ item, onRemove, onReplace }: Omit<AttachmentChipsProps, "attachments"> & { item: StoredAttachment }) {
  const { t } = useTranslation();
  const view = useContext(PresentationContext);
  const [opened, setOpened] = useState(false);
  const [failed, setFailed] = useState(false);
  const { id, name, path, size, loaded, error } = item;
  const state = error !== undefined ? "failed" : path === undefined ? "uploading" : "uploaded";
  const url = !failed && path && attachmentView(path).image && view?.showImages !== false && view?.sessionId && view.target
    ? targetImageUrl(view.actions.api, view.sessionId, view.target, path) : undefined;
  return <Group component="span" className="pi-draft-file" gap={url ? 0 : 5} wrap="nowrap" maw="100%" data-attachment-state={state} title={error ?? path ?? name}>
    {url ? <UnstyledButton type="button" data-action="preview-attachment" aria-label={t("transcript.thumbnail.view", { label: name })} onClick={() => setOpened(true)}>
      <img className="pi-draft-thumb" src={url} alt={name} decoding="async" onError={() => setFailed(true)} />
    </UnstyledButton> : <>
      <IconFileText size={18} />
      <Stack component="span" miw={0} gap={2}>
        <Text span size="xs" truncate>{name}</Text>
        {state === "uploading" ? <Progress value={size ? (loaded / size) * 100 : 0} w={74} maw="100%" size="sm" radius="xl" aria-label={t("composer.attachment.upload", { name })} />
          : error !== undefined ? <Text span size="xs" role="alert">{error || t("composer.attachment.failed")}</Text>
            : <Text span size="xs" c="dimmed">{failed ? t("composer.attachment.unavailable") : size ? formatBytes(size) : path}</Text>}
      </Stack>
    </>}
    {state === "failed" && onReplace && <ActionIcon type="button" size="sm" variant="subtle" data-action="replace-attachment" onClick={() => onReplace(id)} aria-label={t("composer.attachment.replace", { name })}><IconRefresh size={15} /></ActionIcon>}
    <ActionIcon type="button" size="sm" variant="subtle" color="gray" data-action="remove-attachment" onClick={() => onRemove(id)} aria-label={t("composer.attachment.remove", { name })} title={t("composer.attachment.removeTitle")}><IconX size={13} /></ActionIcon>
    {opened && url && <Modal opened centered size="xl" title={name} onClose={() => setOpened(false)}>
      <img className="pi-draft-full" src={url} alt={name} />
    </Modal>}
  </Group>;
}
