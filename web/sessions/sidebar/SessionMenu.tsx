import { sessionTitle } from "../session-title.ts";
import { useTranslation } from "react-i18next";
import { useState, type ReactElement } from "react";
import { ActionIcon } from "@mantine/core";
import { Menu } from "../../design-system/overlay/Menu.tsx";
import { IconDots } from "@tabler/icons-react";
import type { SessionRow } from "../../workbench/store/store-types.ts";
import { CLONEABLE_STATES } from "./sidebar-constants.ts";
import type { RowContext, SessionAction } from "./sidebar-types.ts";

type SessionMenuProps = { target?: ReactElement; sessionRow: SessionRow; rows: RowContext; onSessionAction: SessionAction };

/** A session row's "…" menu: settings, tools, recovery, export, project, entry and archive. */
export function SessionMenu({ target, sessionRow, rows, onSessionAction }: SessionMenuProps) {
  const { t } = useTranslation();
  const { sessionId, state } = sessionRow;
  const [binding, setBinding] = useState(false);
  const entries = rows.entries.filter((entry) => entry.sessionId !== sessionId);
  const closed = state === "closed";
  const sleeping = state === "sleeping";
  const unavailable = state === "unavailable";
  const showCapabilities = !closed && !unavailable;
  const canExport = showCapabilities && !sleeping;
  const canSwitchCwd = (state === "idle" || closed || sleeping) && !sessionRow.compacting;
  const act = (type: string) => () => onSessionAction(type, sessionId);
  async function bind(entryId: string) {
    setBinding(true);
    try { await rows.bindEntry(entryId, sessionId); }
    finally { setBinding(false); }
  }
  return (
    // Long menu: flip to the roomier side and cap to the viewport, scrolling inside (phones).
    <Menu position="bottom-end" withinPortal middlewares={{ flip: { fallbackStrategy: "bestFit" }, shift: true, size: { padding: 8 } }}>
      <Menu.Target>{target ?? <ActionIcon className="management-session-menu" data-action="session-menu" variant="subtle" color="gray" size={24} radius="md" aria-label={t("sidebar.sessionMenu.label", { name: sessionTitle(sessionRow) })}><IconDots size={16} /></ActionIcon>}</Menu.Target>
      <Menu.Dropdown className="management-session-dropdown">
        <Menu.Label>{sessionTitle(sessionRow)}</Menu.Label>
        {/* An archived session has nothing to set: the same dialog opens on its details. */}
        <Menu.Item id="session-settings" onClick={act("settings")}>{closed ? t("sidebar.sessionMenu.details") : t("sidebar.sessionMenu.settings")}</Menu.Item>
        {entries.map((entry) => <Menu.Item key={entry.entryId} data-action="bind-entry" data-entry-id={entry.entryId} title={entry.entryId} disabled={binding} onClick={() => void bind(entry.entryId)}>
          {t("sidebar.sessionMenu.bind", { label: entry.label })}{entries.some((other) => other.entryId !== entry.entryId && other.label === entry.label) ? t("sidebar.sessionMenu.entryId", { id: entry.entryId }) : ""}
        </Menu.Item>)}
        {entries.length > 0 && <Menu.Divider />}
        {showCapabilities && <Menu.Item id="session-tools" onClick={act("tools")}>{t("sidebar.sessionMenu.tools")}</Menu.Item>}
        {showCapabilities && <Menu.Item id="session-skills" onClick={act("skills")}>Skills</Menu.Item>}
        {state === "idle" && <Menu.Item id="reload-session" disabled={rows.nativeActionPending} onClick={act("reload")}>{t("sidebar.sessionMenu.reload")}</Menu.Item>}
        <Menu.Item id="rename-session" disabled={rows.renaming} onClick={act("rename")}>{t("sidebar.sessionMenu.rename")}</Menu.Item>
        {sessionRow.derivation && <Menu.Item id="manage-derived-session" disabled={rows.sessionManaging} onClick={act("derivation")}>{t("sidebar.sessionMenu.manage")}</Menu.Item>}
        {(closed || unavailable) && <Menu.Item id="recover-kernel" disabled={rows.recovering} onClick={act("recover")}>{t("sidebar.sessionMenu.recover")}</Menu.Item>}
        {(closed || sleeping || unavailable) && <Menu.Item id="retarget-session" disabled={rows.recovering} onClick={act("retarget")}>{t("sidebar.sessionMenu.retarget")}</Menu.Item>}
        {canSwitchCwd && <Menu.Item id="switch-session-cwd" disabled={rows.nativeActionPending || rows.recovering} onClick={act("switch-cwd")}>{t("sidebar.sessionMenu.switchCwd")}</Menu.Item>}
        <Menu.Divider />
        {CLONEABLE_STATES.has(state) && <Menu.Item id="clone-session" disabled={rows.nativeActionPending} onClick={act("clone")}>{t("sidebar.sessionMenu.clone")}</Menu.Item>}
        {canExport && <Menu.Item id="export-html" disabled={rows.nativeActionPending} onClick={act("export-html")}>{t("sidebar.sessionMenu.html")}</Menu.Item>}
        {canExport && <Menu.Item id="export-jsonl" disabled={rows.nativeActionPending} onClick={act("export-jsonl")}>{t("sidebar.sessionMenu.jsonl")}</Menu.Item>}
        {!sessionRow.main && <Menu.Item id="project-session" disabled={rows.projectMutating} onClick={act("project")}>{t("sidebar.sessionMenu.project")}</Menu.Item>}
        <Menu.Divider />
        <Menu.Item id="archive-session" disabled={rows.archiving} onClick={act("archive")}>{t("sidebar.sessionMenu.archive")}</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
