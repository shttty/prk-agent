import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { ActionIcon, Group, Tooltip } from "@mantine/core";
import { IconFolder, IconFolderFilled, IconLayoutSidebarRight, IconLayoutSidebarRightFilled, IconTerminal2 } from "@tabler/icons-react";
import { layout } from "../layout/layout-store.ts";
import { handFocus } from "../layout/hand-focus.ts";
import { toggleWorkspace } from "../page/chrome/toggle-workspace.ts";

type StageControlsProps = {
  recoverButton: ReactNode;
  workspaceAvailable: boolean;
  open: boolean;
  terminalEnabled: boolean;
  treeOpen: boolean;
  treePinned: boolean;
  onNewTerminal: () => void;
  layoutMenu: ReactNode;
  debugMenu: ReactNode;
};

/** The stage's top-right buttons, one row: while the workspace is open a strip holding a new shell (where one can exist),
 * the debug tools (in debug mode) and the directory (a pinned, open directory has its own collapse button instead), then the control group: reconnect,
 * the layout menu (workspace open) and the workspace toggle (Ctrl+J). The row is plain content: the page renders it where
 * the stage's top-right corner is (see StageControlsContext). */
export function StageControls({ recoverButton, workspaceAvailable, open, terminalEnabled, treeOpen, treePinned, onNewTerminal, layoutMenu, debugMenu }: StageControlsProps) {
  const { t } = useTranslation();
  const label = open ? t("stage.controls.collapse") : t("stage.controls.expand");
  return <Group gap={2} wrap="nowrap">
    {open ? <Group gap={2} wrap="nowrap" className="pi-pane-controls pi-stage-strip">
      {terminalEnabled ? <Tooltip label={t("stage.controls.terminalTooltip")}><ActionIcon id="new-terminal" size={26} variant="subtle" color="gray" aria-label={t("stage.controls.terminalLabel")} onClick={onNewTerminal}><IconTerminal2 size={17} /></ActionIcon></Tooltip> : null}
      {treePinned && treeOpen ? null : <Tooltip label={t("stage.controls.treeTooltip")}><ActionIcon id="toggle-tree" size={26} variant="subtle" color="gray" aria-label={t("stage.controls.treeLabel")} aria-pressed={treeOpen} onClick={(event) => { layout.set({ treeOpen: !treeOpen }); if (treePinned && !treeOpen) handFocus(event, "collapse-tree"); }}>{treeOpen ? <IconFolderFilled size={17} /> : <IconFolder size={17} />}</ActionIcon></Tooltip>}
      {debugMenu}
    </Group> : null}
    <Group gap={2} wrap="nowrap" id="workspace-controls" className="pi-controls">
      {recoverButton}
      {workspaceAvailable && open ? layoutMenu : null}
      {workspaceAvailable
        ? <Tooltip label={t("stage.controls.shortcut", { label })}><ActionIcon id="toggle-workspace" size={26} variant="subtle" color="gray" aria-label={label} aria-expanded={open} onClick={toggleWorkspace}>{open ? <IconLayoutSidebarRightFilled size={17} /> : <IconLayoutSidebarRight size={17} />}</ActionIcon></Tooltip>
        : null}
    </Group>
  </Group>;
}
