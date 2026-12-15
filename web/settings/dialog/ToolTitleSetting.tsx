import { useTranslation } from "react-i18next";
import type { PageApi } from "../../shell/page/page-types.ts";
import { useEffect, useState } from "react";
import { IconMessageCode } from "@tabler/icons-react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";

const path = "/settings/tool-title";
const label = "settings.toolTitle.label";

export function ToolTitleSetting({ api }: { api: PageApi }) {
  const { t } = useTranslation();
  const [value, setValue] = useState<boolean | null>(null);
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    let current = true;
    api.get<{ enabled: boolean }>(path).then(({ enabled }) => {
      if (!current) return;
      setValue(enabled);
      setStatus("ready");
    }).catch(() => { if (current) setStatus("failed"); });
    return () => { current = false; };
  }, [api]);

  const save = async (enabled: boolean) => {
    setValue(enabled);
    setStatus("saving");
    try {
      const saved = await api.post<{ enabled: boolean }>(path, { enabled });
      setValue(saved.enabled);
      setStatus("ready");
    } catch {
      setValue(value);
      setStatus("failed");
    }
  };

  return <section className="settings-section" data-section="tool-title">
    <h3 className="pi-settings-heading">{t("settings.toolTitle.heading")}</h3>
    <div className="pi-settings-group"><div className="pi-settings-row is-static">
      <span className="pi-settings-icon" aria-hidden="true"><IconMessageCode size={16} stroke={1.7} /></span>
      <span className="pi-settings-title">{t(label)}</span>
      <PrkSwitch id="setting-tool-title" aria-label={t("settings.toolTitle.ariaLabel")} checked={value === true} data-status={status}
        disabled={value === null || status === "saving"} onChange={(event) => void save(event.currentTarget.checked)} />
    </div></div>
    {status === "failed" ? <InlineAlert role="alert" size="xs">{value === null ? t("settings.toolTitle.loadFailed") : t("settings.toolTitle.saveFailed")}</InlineAlert> : null}
  </section>;
}
