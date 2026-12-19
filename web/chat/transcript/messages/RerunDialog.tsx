import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { useState } from "react";
import { Modal } from "../../../design-system/overlay/Modal.tsx";
import { Stack } from "@mantine/core";
import { Text } from "@mantine/core";
import { Group } from "@mantine/core";
import { Button } from "@mantine/core";
export const RERUN_LABELS = { retry: "transcript.dialog.retry", edit: "transcript.dialog.edit" } as const;

/**
 * Asks where 从这里重来 / 改了重发 should happen: back up this session (default) or fork a new one. The rerun control mounts
 * it on first use; it opens one render after mounting because Mantine records the element to return focus to only
 * when `opened` changes.
 */
export type RerunRequest = { mode: "retry" | "edit"; canFork: boolean };
type RerunDialogProps = { request: RerunRequest | null; onClose: () => void; onConfirm: (destination: "new" | "here") => void };

export function RerunDialog({ request, onClose, onConfirm }: RerunDialogProps) {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const mode = request?.mode;
  const canFork = Boolean(request?.canFork);
  const action = mode === "edit" ? t("transcript.dialog.editQuestion") : t("transcript.dialog.retryQuestion");
  return <Modal opened={mounted && Boolean(request)} onClose={onClose} title={mode ? t(RERUN_LABELS[mode]) : ""} centered size={440}>
    <Stack gap="sm" className="pi-rerun-dialog">
      <Text size="sm">{action}</Text>
      <Text id="kernel-rollback-warning" size="xs" c="dimmed">{t("transcript.dialog.warning")}</Text>
      <Group justify="flex-end" gap="xs" mt="xs">
        <Button data-action="cancel" variant="default" onClick={onClose}>{t("transcript.dialog.cancel")}</Button>
        <Button data-action="fork" variant="default" disabled={!canFork} title={canFork ? undefined : t("transcript.dialog.disabled")} onClick={() => onConfirm("new")}>{t("transcript.dialog.fork")}</Button>
        <Button data-action="current" data-autofocus onClick={() => onConfirm("here")}>{t("transcript.dialog.current")}</Button>
      </Group>
    </Stack>
  </Modal>;
}
