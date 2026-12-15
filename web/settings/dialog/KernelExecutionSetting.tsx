import { useTranslation } from "react-i18next";
import type { KernelExecutionSettings } from "../../../src/gateway/wire/web-types.ts";
import type { PageApi } from "../../shell/page/page-types.ts";
import { useEffect, useState } from "react";
import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { IconBrandPython, IconStack2 } from "@tabler/icons-react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";

const path = "/settings/kernel-execution";
const label = "settings.kernel.execution";
const modes = [
  { value: "async", label: "settings.kernel.async" },
  { value: "thread", label: "settings.kernel.thread" },
  { value: "isolated", label: "settings.kernel.isolated" },
] as const satisfies { value: KernelExecutionSettings["defaultCellMode"]; label: string }[];

type KernelExecutionSettingProps = { api: PageApi };

export function KernelExecutionSetting({ api }: KernelExecutionSettingProps) {
  const { t } = useTranslation();
  const [value, setValue] = useState<KernelExecutionSettings | null>(null);
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    let current = true;
    api.get<KernelExecutionSettings>(path).then((settings) => {
      if (!current) return;
      setValue(settings);
      setStatus("ready");
    }).catch(() => { if (current) setStatus("failed"); });
    return () => { current = false; };
  }, [api]);

  const save = async (next: KernelExecutionSettings) => {
    setValue(next);
    setStatus("saving");
    try {
      setValue(await api.post<KernelExecutionSettings>(path, next));
      setStatus("ready");
    } catch {
      setValue(value);
      setStatus("failed");
    }
  };

  const disabled = value === null || status === "saving";
  return <section className="settings-section" data-section="kernel-execution">
    <h3 className="pi-settings-heading">Kernel</h3>
    <div className="pi-settings-group">
      <div className="pi-settings-row is-static">
        <span className="pi-settings-icon" aria-hidden="true"><IconBrandPython size={16} stroke={1.7} /></span>
        <span className="pi-settings-title">{t(label)}</span>
        <PrkSwitch id="setting-kernel-async-execution" aria-label={t("settings.kernel.ariaLabel")} checked={value?.asyncExecution === true} data-status={status}
          disabled={disabled} onChange={(event) => { if (value) void save({ ...value, asyncExecution: event.currentTarget.checked }); }} />
      </div>
      <div className="pi-settings-row is-static is-select">
        <span className="pi-settings-icon" aria-hidden="true"><IconStack2 size={16} stroke={1.7} /></span>
        <label className="pi-settings-title" htmlFor="setting-kernel-default-cell-mode">{t("settings.kernel.isolation")}</label>
        <SettingsSelect id="setting-kernel-default-cell-mode" size="xs" w={120} value={value?.defaultCellMode ?? ""} options={value ? modes.map(({ value, label }) => ({ value, label: t(label) })) : []}
          data-status={status} disabled={disabled} onChange={(next) => {
            const mode = modes.find(({ value: item }) => item === next);
            if (value && mode) void save({ ...value, defaultCellMode: mode.value });
          }} />
      </div>
    </div>
    {status === "failed" ? <InlineAlert role="alert" size="xs">{value === null ? t("settings.kernel.loadFailed") : t("settings.kernel.saveFailed")}</InlineAlert> : null}
  </section>;
}
