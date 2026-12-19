import { useTranslation } from "react-i18next";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import { Text } from "@mantine/core";
import { Group } from "@mantine/core";
import { Button } from "@mantine/core";
import type { CloseConfirm } from "../session-workspace/workspace-types.ts";
import { baseName } from "../file-paths/base-name.ts";

/** Closing a tab with unsaved text asks first. `confirm`: `{ id, path }` or null. */
type ConfirmCloseDialogProps = { confirm: CloseConfirm | null; onCancel: () => void; onDiscard: (id: string) => void };

export function ConfirmCloseDialog({ confirm, onCancel, onDiscard }: ConfirmCloseDialogProps) {
  const { t } = useTranslation();
  return <Modal id="confirm-close-dialog" opened={Boolean(confirm)} onClose={onCancel} title={confirm ? t("workspace.close.title", { name: baseName(confirm.path) }) : ""} size="sm" centered>
    <Text size="sm">{t("workspace.close.dirty")}</Text>
    <Group justify="flex-end" gap="xs" mt="md">
      <Button variant="default" data-action="cancel" onClick={onCancel}>{t("workspace.close.cancel")}</Button>
      <Button id="confirm-close-discard" color="red" onClick={() => { if (confirm) onDiscard(confirm.id); }}>{t("workspace.close.discard")}</Button>
    </Group>
  </Modal>;
}
