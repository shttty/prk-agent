import { useTranslation } from "react-i18next";
import { useState, type FormEvent } from "react";
import { Button, Group, Stack, TextInput } from "@mantine/core";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import type { ProjectPayload } from "../sidebar/sidebar-types.ts";
import { FormError } from "../../design-system/form-error/FormError.tsx";

type NewProjectDialogProps = { opened: boolean; onClose: () => void; projects: readonly ProjectPayload[]; onConfirm: (name: string) => void };

export function NewProjectDialog({ opened, onClose, projects, onConfirm }: NewProjectDialogProps) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  function close() { setName(""); setError(""); onClose(); }
  function submit(event: FormEvent) {
    event.preventDefault();
    event.stopPropagation();
    const trimmed = name.trim();
    if (!trimmed) return setError(t("sessionDialogs.newProjectDialog.required"));
    if (projects.some((project) => project.name === trimmed)) return setError(t("sessionDialogs.newProjectDialog.duplicate", { trimmed }));
    onConfirm(trimmed);
    close();
  }
  return <Modal stackId="new-project" id="new-project-dialog" opened={opened} onClose={close} title={t("sessionDialogs.newProjectDialog.title")} centered size={400} className="management-modal" closeButtonProps={{ "aria-label": t("sessionDialogs.newProjectDialog.close") }}>
    <form onSubmit={submit}>
      <Stack gap="md">
        <TextInput id="new-project-name" label={t("sessionDialogs.newProjectDialog.name")} value={name} maxLength={200} data-autofocus onChange={(event) => { setName(event.currentTarget.value); setError(""); }} />
        <FormError id="new-project-error">{error}</FormError>
        <Group justify="flex-end">
          <Button variant="default" onClick={close}>{t("sessionDialogs.newProjectDialog.cancel")}</Button>
          <Button type="submit" data-action="confirm-new-project">{t("sessionDialogs.newProjectDialog.confirm")}</Button>
        </Group>
      </Stack>
    </form>
  </Modal>;
}
