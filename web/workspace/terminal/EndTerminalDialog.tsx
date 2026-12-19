import { useTranslation } from "react-i18next";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import { Text } from "@mantine/core";
import { Group } from "@mantine/core";
import { Button } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";

type EndTerminalDialogProps = { ending: string | null; error: string; busy: boolean; noCleanupAfterDisconnect?: boolean; onCancel: () => void; onConfirm: () => void };

/** Closing a shell asks first. `ending`: the shell's name or null. The text promises nothing about what survives the close.
 * `noCleanupAfterDisconnect`: the target reported `cleanup:"normal-close-only"` (no Linux parent-death signal there). */
export function EndTerminalDialog({ ending, error, busy, noCleanupAfterDisconnect = false, onCancel, onConfirm }: EndTerminalDialogProps) {
  const { t } = useTranslation();
  return <Modal backDisabled={busy} id="end-terminal-dialog" opened={Boolean(ending)} onClose={onCancel} title={ending ? t("terminal.end.title") : ""} size="sm" centered>
    <Text size="sm">{t("terminal.end.warning")}</Text>
    {noCleanupAfterDisconnect ? <Text size="sm" c="dimmed" data-cleanup="normal-close-only">{t("terminal.end.cleanup")}</Text> : null}
    {error ? <InlineAlert mt="xs">{error}</InlineAlert> : null}
    <Group justify="flex-end" gap="xs" mt="md">
      <Button variant="default" data-action="cancel" onClick={onCancel}>{t("terminal.end.cancel")}</Button>
      <Button id="confirm-end-terminal" color="red" loading={busy} onClick={onConfirm}>{t("terminal.end.confirm")}</Button>
    </Group>
  </Modal>;
}
