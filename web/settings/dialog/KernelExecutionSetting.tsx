import type { KernelExecutionSettings } from "../../../src/gateway/wire/web-types.ts";
import type { PageApi } from "../../shell/page/page-types.ts";
import { useEffect, useState } from "react";
import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { IconBrandPython, IconStack2 } from "@tabler/icons-react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";

const path = "/settings/kernel-execution";
const label = "kernel 异步执行";
const modes = [
  { value: "async", label: "异步" },
  { value: "thread", label: "线程" },
  { value: "isolated", label: "进程" },
] satisfies { value: KernelExecutionSettings["defaultCellMode"]; label: string }[];

type KernelExecutionSettingProps = { api: PageApi };

export function KernelExecutionSetting({ api }: KernelExecutionSettingProps) {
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
        <span className="pi-settings-title">{label}</span>
        <PrkSwitch id="setting-kernel-async-execution" aria-label={label} checked={value?.asyncExecution === true} data-status={status}
          disabled={disabled} onChange={(event) => { if (value) void save({ ...value, asyncExecution: event.currentTarget.checked }); }} />
      </div>
      <div className="pi-settings-row is-static is-select">
        <span className="pi-settings-icon" aria-hidden="true"><IconStack2 size={16} stroke={1.7} /></span>
        <label className="pi-settings-title" htmlFor="setting-kernel-default-cell-mode">cell 隔离粒度</label>
        <SettingsSelect id="setting-kernel-default-cell-mode" size="xs" w={120} value={value?.defaultCellMode ?? ""} options={value ? modes : []}
          data-status={status} disabled={disabled} onChange={(next) => {
            const mode = modes.find(({ value: item }) => item === next);
            if (value && mode) void save({ ...value, defaultCellMode: mode.value });
          }} />
      </div>
    </div>
    {status === "failed" ? <InlineAlert role="alert" size="xs">{value === null ? "读取执行设置失败。" : "保存执行设置失败。"}</InlineAlert> : null}
  </section>;
}
