import { useTranslation } from "react-i18next";
import { ActionIcon } from "@mantine/core";
import { Menu } from "../../design-system/overlay/Menu.tsx";
import { IconPlus } from "@tabler/icons-react";
import { IconDots } from "@tabler/icons-react";
import { IconArchive } from "@tabler/icons-react";
import { IconPencil } from "@tabler/icons-react";
import { IconNotes } from "@tabler/icons-react";
import { IconFolderCog } from "@tabler/icons-react";
import type { OpenDialog, ProjectPayload } from "./sidebar-types.ts";
/**
 * Actions shown on real project headings. The primary create button already defaults to no project.
 */
type ProjectGroupActionsProps = { project: ProjectPayload; empty?: boolean; creating: boolean; onOpen: OpenDialog };

export function ProjectGroupActions({ project, empty = false, creating, onOpen }: ProjectGroupActionsProps) {
  const { t } = useTranslation();
  const create = () => onOpen("create", undefined, project);
  const { id, name } = project;
  return <>
    <ActionIcon className="management-group-add" data-action="create-session" data-project={id} variant="subtle" color="gray" size={24} aria-label={t("sidebar.projectGroupActions.createLabel", { name })} title={t("sidebar.projectGroupActions.createTitle", { name })} disabled={creating} onClick={create}><IconPlus size={15} /></ActionIcon>
    <Menu position="bottom-end" withinPortal>
      <Menu.Target><ActionIcon className="management-group-menu" data-action="project-menu" data-project={id} variant="subtle" color="gray" size={24} aria-label={t("sidebar.projectGroupActions.actions", { name })}><IconDots size={15} /></ActionIcon></Menu.Target>
      <Menu.Dropdown>
        <Menu.Item data-action="project-create-session" data-project={id} leftSection={<IconPlus size={14} />} disabled={creating} onClick={create}>{t("sidebar.projectGroupActions.create")}</Menu.Item>
        <Menu.Item data-action="rename-project" data-project={id} leftSection={<IconPencil size={14} />} onClick={() => onOpen("rename-project", undefined, project)}>{t("sidebar.projectGroupActions.rename")}</Menu.Item>
        <Menu.Item data-action="project-defaults" data-project={id} leftSection={<IconFolderCog size={14} />} onClick={() => onOpen("project-defaults", undefined, project)}>{t("sidebar.projectGroupActions.defaults")}</Menu.Item>
        <Menu.Item data-action="project-memory" data-project={id} leftSection={<IconNotes size={14} />} onClick={() => onOpen("project-memory", undefined, project)}>{t("sidebar.projectGroupActions.memory")}</Menu.Item>
        <Menu.Item data-action="archive-project" data-project={id} leftSection={<IconArchive size={14} />} onClick={() => onOpen("archive-project", undefined, project)}>{empty ? t("sidebar.projectGroupActions.remove") : t("sidebar.projectGroupActions.archive")}</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  </>;
}
