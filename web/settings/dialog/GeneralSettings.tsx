import { useTranslation } from "react-i18next";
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
import { Row } from "./SettingsRow.tsx";
import { LanguageSetting } from "./LanguageSetting.tsx";
import { ModelDefaultsSetting } from "./ModelDefaultsSetting.tsx";
import { ToolTitleSetting } from "./ToolTitleSetting.tsx";

type LayoutStatus = { kind: "reset" } | { kind: "copied" } | { kind: "manual"; code: string } | null;

type GeneralSettingsProps = {
  onReset: () => void;
  layoutContext: () => LayoutCodeContext;
  api: PageApi;
};

export function GeneralSettings({ onReset, layoutContext, api }: GeneralSettingsProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<LayoutStatus>(null);
  const available = notificationsAvailable();
  const [notify, setNotify] = useState(() => askNotifyEnabled());
  const [refused, setRefused] = useState(false);

  const copy = async () => {
    const code = await encodeLayoutCode(layoutContext());
    try {
      await navigator.clipboard.writeText(code);
      setStatus({ kind: "copied" });
    } catch {
      setStatus({ kind: "manual", code });
    }
  };

  const toggleNotify = async (on: boolean) => {
    if (!on) { disableAskNotify(); setNotify(false); setRefused(false); return; }
    const granted = await enableAskNotify();
    setNotify(granted);
    setRefused(!granted);
  };

  return <div className="pi-settings-body">
    <ModelDefaultsSetting api={api} />
    <LanguageSetting />
    <section className="settings-section" data-section="layout">
      <h3 className="pi-settings-heading">{t("settings.general.layout")}</h3>
      <div className="pi-settings-group">
        <Row id="reset-layout" icon={IconLayoutBoardSplit} title={t("settings.general.reset")} fact={status?.kind === "reset" ? t("settings.general.resetDone") : null} factProps={{ id: "settings-status", "data-status": "reset", role: "status" }} onClick={() => { onReset(); setStatus({ kind: "reset" }); }} />
        <Row id="copy-layout-code" icon={IconClipboardCopy} title={t("settings.general.copy")} fact={status?.kind === "copied" ? t("settings.general.copied") : null} factProps={{ id: "settings-status", "data-status": "copied", role: "status" }} onClick={() => void copy()} />
      </div>
      {status?.kind === "manual" ? <Textarea id="layout-code" label={t("settings.general.code")} readOnly autosize maxRows={6} value={status.code} onFocus={(event) => event.currentTarget.select()} /> : null}
    </section>
    <section className="settings-section" data-section="notify">
      <h3 className="pi-settings-heading">{t("settings.general.reminders")}</h3>
      <div className="pi-settings-group"><div className="pi-settings-row is-static">
        <span className="pi-settings-icon" aria-hidden="true"><IconBell size={16} stroke={1.7} /></span>
        <span className="pi-settings-title">{t("settings.general.notify")}</span>
        <PrkSwitch id="setting-ask-notify" checked={notify} disabled={!available} aria-label={t("settings.general.notifyLabel")} onChange={(event) => void toggleNotify(event.currentTarget.checked)} />
      </div></div>
      {!available ? <Text id="ask-notify-note" size="xs" c="dimmed">{t("settings.general.insecure")}</Text> : refused ? <Text id="ask-notify-note" size="xs" c="dimmed">{t("settings.general.refused")}</Text> : null}
    </section>
    <ToolTitleSetting api={api} />
  </div>;
}
