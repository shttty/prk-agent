import { useState } from "react";
import { ActionIcon, Menu } from "@mantine/core";
import { IconDots } from "@tabler/icons-react";
import type { SessionRow } from "../../workbench/store/store-types.ts";
import { CLONEABLE_STATES } from "./sidebar-constants.ts";
import type { RowContext, SessionAction } from "./sidebar-types.ts";

type SessionMenuProps = { sessionRow: SessionRow; rows: RowContext; onSessionAction: SessionAction };

/** A session row's "…" menu: settings, tools, recovery, export, project, entry and archive. */
export function SessionMenu({ sessionRow, rows, onSessionAction }: SessionMenuProps) {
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
      <Menu.Target><ActionIcon className="management-session-menu" data-action="session-menu" variant="subtle" color="gray" size={30} radius="md" mr={6} aria-label={`${sessionRow.label || sessionId}的会话设置`}><IconDots size={16} /></ActionIcon></Menu.Target>
      <Menu.Dropdown className="management-session-dropdown">
        <Menu.Label>{sessionRow.label || sessionId}</Menu.Label>
        {/* An archived session has nothing to set: the same dialog opens on its details. */}
        <Menu.Item id="session-settings" onClick={act("settings")}>{closed ? "会话详情" : "会话设置"}</Menu.Item>
        {entries.map((entry) => <Menu.Item key={entry.entryId} data-action="bind-entry" data-entry-id={entry.entryId} title={entry.entryId} disabled={binding} onClick={() => void bind(entry.entryId)}>
          绑定 {entry.label}{entries.some((other) => other.entryId !== entry.entryId && other.label === entry.label) ? ` · ${entry.entryId}` : ""}
        </Menu.Item>)}
        {entries.length > 0 && <Menu.Divider />}
        {showCapabilities && <Menu.Item id="session-tools" onClick={act("tools")}>工具</Menu.Item>}
        {showCapabilities && <Menu.Item id="session-skills" onClick={act("skills")}>Skills</Menu.Item>}
        {state === "idle" && <Menu.Item id="reload-session" disabled={rows.nativeActionPending} onClick={act("reload")}>重载</Menu.Item>}
        <Menu.Item id="rename-session" disabled={rows.renaming} onClick={act("rename")}>重命名</Menu.Item>
        {sessionRow.derivation && <Menu.Item id="manage-derived-session" disabled={rows.sessionManaging} onClick={act("derivation")}>派生会话管理</Menu.Item>}
        {(closed || unavailable) && <Menu.Item id="recover-kernel" disabled={rows.recovering} onClick={act("recover")}>恢复执行环境</Menu.Item>}
        {(closed || sleeping || unavailable) && <Menu.Item id="retarget-session" disabled={rows.recovering} onClick={act("retarget")}>换到新的执行环境…</Menu.Item>}
        {canSwitchCwd && <Menu.Item id="switch-session-cwd" disabled={rows.nativeActionPending || rows.recovering} onClick={act("switch-cwd")}>切换工作目录…</Menu.Item>}
        <Menu.Divider />
        {CLONEABLE_STATES.has(state) && <Menu.Item id="clone-session" disabled={rows.nativeActionPending} onClick={act("clone")}>复制为新会话</Menu.Item>}
        {canExport && <Menu.Item id="export-html" disabled={rows.nativeActionPending} onClick={act("export-html")}>导出为 HTML</Menu.Item>}
        {canExport && <Menu.Item id="export-jsonl" disabled={rows.nativeActionPending} onClick={act("export-jsonl")}>导出为 JSONL</Menu.Item>}
        {!sessionRow.main && <Menu.Item id="project-session" disabled={rows.projectMutating} onClick={act("project")}>所属项目</Menu.Item>}
        <Menu.Divider />
        <Menu.Item id="archive-session" disabled={rows.archiving} onClick={act("archive")}>归档…</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
