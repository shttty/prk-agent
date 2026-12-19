import { useTranslation } from "react-i18next";
import { useState } from "react";
import { ActionIcon } from "@mantine/core";
import { Menu } from "../../design-system/overlay/Menu.tsx";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import { Stack } from "@mantine/core";
import { Group } from "@mantine/core";
import { Button } from "@mantine/core";
import { Text } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { IconDots } from "@tabler/icons-react";
import type { PublicExecutionTarget } from "../../../src/gateway/wire/web-types.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import type { OpenDialog, SessionGroup } from "./sidebar-types.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import { runDialogAction } from "../dialogs/run-dialog-action.ts";
import { FormError } from "../../design-system/form-error/FormError.tsx";
import type { WorkbenchState } from "../../workbench/store/store-types.ts";
/** `+` (new session on this instance) and `…` (settings / delete) of an instance group header, with the delete confirmation. */
type InstanceGroupActionsProps = { group: SessionGroup; actions: WorkbenchActions; creating: boolean; onOpen: OpenDialog };

export function InstanceGroupActions({ group, actions, creating, onOpen }: InstanceGroupActionsProps) {
  const { t } = useTranslation();
  const targetMutating = useWorkbench((state: WorkbenchState) => state.pending.has("targetMutating"));
  const [pendingDelete, setPendingDelete] = useState<PublicExecutionTarget | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const closeDelete = () => { setPendingDelete(null); setDeleteError(""); };
  const removeInstance = () => pendingDelete && runDialogAction(() => actions.deleteTarget(pendingDelete.id), closeDelete, setDeleteError, t("sidebar.instanceGroupActions.failed"), t("sidebar.instanceGroupActions.fallback"));
  const { target } = group;
  if (!target) return null;
  return <>
    <ActionIcon className="management-group-add" data-action="create-session" data-target={target.id} variant="subtle" color="gray" size={24} aria-label={t("sidebar.instanceGroupActions.createLabel", { name: group.name })} title={t("sidebar.instanceGroupActions.createTitle", { name: group.name })} disabled={creating} onClick={() => onOpen("create", target.id)}><IconPlus size={15} /></ActionIcon>
    <Menu position="bottom-end" withinPortal>
      <Menu.Target><ActionIcon className="management-group-menu" data-action="instance-menu" data-target={target.id} variant="subtle" color="gray" size={24} aria-label={t("sidebar.instanceGroupActions.settingsLabel", { name: group.name })}><IconDots size={15} /></ActionIcon></Menu.Target>
      <Menu.Dropdown>
        <Menu.Item data-action="instance-settings" data-target={target.id} onClick={() => onOpen("instance", target.id)}>{t("sidebar.instanceGroupActions.settings")}</Menu.Item>
        <Menu.Item data-action="delete-instance" data-target={target.id} color="red" disabled={targetMutating} onClick={() => setPendingDelete(target)}>{t("sidebar.instanceGroupActions.remove")}</Menu.Item>
      </Menu.Dropdown>
    </Menu>
    <Modal id="delete-instance-confirm" opened={Boolean(pendingDelete)} onClose={closeDelete} title={t("sidebar.instanceGroupActions.title")} centered size={380}>
      <Stack gap="md">
        <Text>{pendingDelete?.label}</Text>
        <FormError>{deleteError}</FormError>
        <Group justify="flex-end"><Button data-action="cancel-delete-instance" variant="default" onClick={closeDelete}>{t("sidebar.instanceGroupActions.cancel")}</Button><Button data-action="confirm-delete-instance" color="red" loading={targetMutating} onClick={() => void removeInstance()}>{t("sidebar.instanceGroupActions.confirm")}</Button></Group>
      </Stack>
    </Modal>
  </>;
}
