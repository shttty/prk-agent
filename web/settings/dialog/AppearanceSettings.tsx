import type { LayoutCodeContext } from "../../shell/layout/layout-types.ts";
import type { PageApi } from "../../shell/page/page-types.ts";
import { useState } from "react";
import { Text, Textarea } from "@mantine/core";
import { IconBell, IconClipboardCopy, IconLayoutBoardSplit } from "@tabler/icons-react";
import { askNotifyEnabled } from "../../chat/ask-alert/ask-notify-enabled.js";
import { disableAskNotify } from "../../chat/ask-alert/disable-ask-notify.js";
import { enableAskNotify } from "../../chat/ask-alert/enable-ask-notify.js";
import { notificationsAvailable } from "../../chat/ask-alert/notifications-available.js";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import { encodeLayoutCode } from "../../shell/layout/encode-layout-code.ts";
import ThemeSettings from "../theme-library/ThemeSettings.tsx";
import { Row } from "./SettingsRow.tsx";
import { TerminalDisplaySettings } from "./TerminalDisplaySettings.tsx";
import { VisualEffectsSettings } from "./VisualEffectsSettings.tsx";

type LayoutStatus = { kind: "reset" } | { kind: "copied" } | { kind: "manual"; code: string };

type AppearanceSettingsProps = {
  onReset: () => void;
  layoutContext: () => LayoutCodeContext;
  setShowImages: (enabled: boolean) => void;
  api: PageApi;
};

export function AppearanceSettings({ onReset, layoutContext, setShowImages, api }: AppearanceSettingsProps) {
  const [status, setStatus] = useState<LayoutStatus | null>(null);
  const available = notificationsAvailable();
  const [notify, setNotify] = useState(askNotifyEnabled);
  const [refused, setRefused] = useState(false);

  const copy = async () => {
    const code = await encodeLayoutCode(layoutContext());
    try { await navigator.clipboard.writeText(code); setStatus({ kind: "copied" }); }
    catch { setStatus({ kind: "manual", code }); }
  };

  const toggleNotify = async (on: boolean) => {
    if (!on) { disableAskNotify(); setNotify(false); setRefused(false); return; }
    const granted = await enableAskNotify();
    setNotify(granted);
    setRefused(!granted);
  };

  return <div className="pi-settings-body">
    <ThemeSettings api={api} />
    <VisualEffectsSettings setShowImages={setShowImages} />
    <TerminalDisplaySettings />
    <section className="settings-section" data-section="layout">
      <h3 className="pi-settings-heading">布局</h3>
      <div className="pi-settings-group">
        <Row id="reset-layout" icon={IconLayoutBoardSplit} title="重置布局" fact={status?.kind === "reset" ? "已重置" : null} factProps={{ id: "settings-status", "data-status": "reset", role: "status" }} onClick={() => { onReset(); setStatus({ kind: "reset" }); }} />
        <Row id="copy-layout-code" icon={IconClipboardCopy} title="复制布局码" fact={status?.kind === "copied" ? "已复制" : null} factProps={{ id: "settings-status", "data-status": "copied", role: "status" }} onClick={() => void copy()} />
      </div>
      {status?.kind === "manual" ? <Textarea id="layout-code" label="布局码" readOnly autosize maxRows={6} value={status.code} onFocus={(event) => event.currentTarget.select()} /> : null}
    </section>
    <section className="settings-section" data-section="notify">
      <h3 className="pi-settings-heading">提醒</h3>
      <div className="pi-settings-group"><div className="pi-settings-row is-static">
        <span className="pi-settings-icon" aria-hidden="true"><IconBell size={16} stroke={1.7} /></span>
        <span className="pi-settings-title">提问等待时发系统通知</span>
        <PrkSwitch id="setting-ask-notify" checked={notify} disabled={!available} aria-label="提问等待时发系统通知" onChange={(event) => void toggleNotify(event.currentTarget.checked)} />
      </div></div>
      {!available ? <Text id="ask-notify-note" size="xs" c="dimmed">需要 HTTPS 或 localhost 访问。</Text> : refused ? <Text id="ask-notify-note" size="xs" c="dimmed">浏览器未允许通知。</Text> : null}
    </section>
  </div>;
}
