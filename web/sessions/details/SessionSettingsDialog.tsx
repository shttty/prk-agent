import "./details.css";
import { memo } from "react";
import { useState } from "react";
import { Modal } from "@mantine/core";
import { Tabs } from "@mantine/core";
import { SessionDetails } from "./SessionDetails.tsx";
import { SessionSettings } from "./SessionSettings.tsx";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import type { WorkbenchState } from "../../workbench/store/store-types.ts";
type SessionSettingsDialogProps = { actions: WorkbenchActions; sessionId: string; opened: boolean; onClose: () => void };

/** 会话设置 of `sessionId`, with its 会话详情 as a second view; an archived session has nothing to set and shows only the details. */
export const SessionSettingsDialog = memo(function SessionSettingsDialog({ actions, sessionId, opened, onClose }: SessionSettingsDialogProps) {
  const closed = useWorkbench((state: WorkbenchState) => state.sessions.get(sessionId)?.state === "closed");
  const title = closed ? "会话详情" : "会话设置";
  // The body (its subscriptions and the stats request) exists only while open, so every opening starts on 设置.
  return <Modal opened={opened} onClose={onClose} closeButtonProps={{ "aria-label": `关闭${title}`, id: "close-session-settings" }} title={title} size="lg">
    {closed ? <SessionDetails actions={actions} sessionId={sessionId} opened={opened} /> : <SessionViews actions={actions} sessionId={sessionId} opened={opened} />}
  </Modal>;
});

function SessionViews({ actions, sessionId, opened }: Omit<SessionSettingsDialogProps, "onClose">) {
  const [view, setView] = useState<"settings" | "details">("settings");
  // keepMounted off: 详情 (and its stats request) mounts only when picked.
  return <Tabs value={view} onChange={(next) => setView(next === "details" ? "details" : "settings")} keepMounted={false} color="var(--pi-ink)" className="session-views">
    <Tabs.List mb="lg">
      <Tabs.Tab value="settings" data-session-view="settings">设置</Tabs.Tab>
      <Tabs.Tab value="details" data-session-view="details">详情</Tabs.Tab>
    </Tabs.List>
    <Tabs.Panel value="settings"><SessionSettings actions={actions} sessionId={sessionId} opened={opened} /></Tabs.Panel>
    <Tabs.Panel value="details"><SessionDetails actions={actions} sessionId={sessionId} opened={opened} /></Tabs.Panel>
  </Tabs>;
}
