import { useTranslation } from "react-i18next";
import { useState, type FormEvent } from "react";
import type { SessionRow } from "../../workbench/store/store-types.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import { makeId } from "./make-id.ts";
import { useWorkbenchStore } from "../../workbench/subscription/use-workbench-store.ts";
import { ProjectSelector } from "./ProjectSelector.tsx";
import { useProjectChoice } from "./use-project-choice.ts";
import { Stack } from "@mantine/core";
import { FormError } from "../../design-system/form-error/FormError.tsx";
import { Group } from "@mantine/core";
import { Button } from "@mantine/core";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import type { WorkbenchState } from "../../workbench/store/store-types.ts";
type ProjectDialogProps = { actions: WorkbenchActions; onClose: () => void; sessionRow: SessionRow | undefined };

export function ProjectDialog({ actions, onClose, sessionRow }: ProjectDialogProps) {
  const { t } = useTranslation();
  const store = useWorkbenchStore();
  const saving = useWorkbench((state: WorkbenchState) => state.pending.has("projectMutating"));
  const choice = useProjectChoice(sessionRow?.projectId);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!sessionRow) return;
    const resolved = choice.resolve();
    const project = resolved.name ? { id: makeId("project"), name: resolved.name } : resolved.project;
    setError("");
    if (await actions.assignProject(project ?? null)) onClose();
    else setError(store.getSnapshot().session.error || t("sessionDialogs.projectDialog.failed"));
  }
  return <form onSubmit={(event) => void submit(event)}><Stack gap="md"><ProjectSelector choice={choice} disabled={saving} /><FormError id="project-assignment-error">{error}</FormError><Group justify="flex-end"><Button variant="default" onClick={onClose}>{t("sessionDialogs.projectDialog.cancel")}</Button><Button type="submit" loading={saving}>{t("sessionDialogs.projectDialog.save")}</Button></Group></Stack></form>;
}
