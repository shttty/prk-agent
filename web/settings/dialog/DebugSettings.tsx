import { useTranslation } from "react-i18next";
import type { PageApi } from "../../shell/page/page-types.ts";
import { useEffect, useState } from "react";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { useWorkbenchStore } from "../../workbench/subscription/use-workbench-store.ts";
import { IconDeviceDesktopAnalytics, IconActivity, IconNetwork } from "@tabler/icons-react";
import { NumberInput, Text, TextInput } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import { DebugModeSetting } from "./DebugModeSetting.tsx";
import { ReplayBrowser } from "./ReplayBrowser.tsx";
import { useMetricsSettings } from "./use-metrics-settings.ts";

const label = "settings.debug.metrics";
// The Gateway rejects anything else too; this keeps the hint next to the field.
const PORT_RANGE = { min: 1024, max: 65_535 };

/** Settings → System → Debugging: the browser-only debug mode, and the Gateway's metrics endpoint (global config, applied at once). */
export function DebugSettings({ api }: { api: PageApi }) {
  const { t } = useTranslation();
  const { actions } = useWorkbenchStore();
  const recording = useWorkbench(state => state.recording);
  const active = recording instanceof AbortController;
  const enabled = active || !!recording?.enabled;
  const ready = useWorkbench(state => Boolean(state.recordingEvents));
  const { view, failure, setFailure, saving, save } = useMetricsSettings(api);
  const [draft, setDraft] = useState<number | string>(() => view?.port ?? "");
  const [host, setHost] = useState(() => view?.host ?? "");
  useEffect(() => { if (view) { setDraft(view.port); setHost(view.host); } }, [view]);

  const commitPort = () => {
    if (!view || saving || draft === view.port) return;
    if (typeof draft !== "number" || !Number.isInteger(draft) || draft < PORT_RANGE.min || draft > PORT_RANGE.max) {
      setFailure(t("settings.debug.portRange", { min: PORT_RANGE.min, max: PORT_RANGE.max }));
      setDraft(view.port);
      return;
    }
    void save({ enabled: view.enabled, host: view.host, port: draft }).then((applied) => { if (!applied) setDraft(view.port); });
  };

  // The Gateway checks that it is an IP literal.
  const commitHost = () => {
    if (!view || saving || host.trim() === view.host) return;
    void save({ enabled: view.enabled, host: host.trim(), port: view.port }).then((applied) => { if (!applied) setHost(view.host); });
  };

  const error = failure || view?.error || "";
  return <section className="settings-section" data-section="debug">
    <h3 className="pi-settings-heading">{t("settings.debug.heading")}</h3>
    <div className="pi-settings-group">
      <DebugModeSetting />
      <div className="pi-settings-row is-static">
        <span className="pi-settings-icon" aria-hidden="true"><IconDeviceDesktopAnalytics size={16} stroke={1.7} /></span>
        <div className="pi-settings-title">
          <label htmlFor="setting-telemetry-enabled">{t("settings.recording.label")}</label>
          <Text id="recording-hint" size="xs" c="dimmed">{t("settings.recording.hint")}</Text>
          {active && !ready && <Text size="xs" role="status">{t("settings.recording.starting")}</Text>}
        </div>
        <PrkSwitch id="setting-telemetry-enabled" data-action="toggle-recording" aria-describedby="recording-hint" checked={enabled}
          onChange={event => void actions.setRecording(event.currentTarget.checked)} />
      </div>
      <div className="pi-settings-row is-static">
        <span className="pi-settings-icon" aria-hidden="true"><IconActivity size={16} stroke={1.7} /></span>
        <label className="pi-settings-title" htmlFor="setting-metrics-enabled">{t(label)}</label>
        <NumberInput id="setting-metrics-port" aria-label={t("settings.debug.port")} size="xs" w={72} hideControls allowDecimal={false} allowNegative={false}
          value={draft} disabled={!view || saving} onChange={setDraft} onBlur={commitPort} onKeyDown={(event) => { if (event.key === "Enter") commitPort(); }} />
        <PrkSwitch id="setting-metrics-enabled" checked={view?.enabled === true} disabled={!view || saving}
          onChange={(event) => { if (view) void save({ enabled: event.currentTarget.checked, host: view.host, port: view.port }); }} />
      </div>
      <div className="pi-settings-row is-static">
        <span className="pi-settings-icon" aria-hidden="true"><IconNetwork size={16} stroke={1.7} /></span>
        <label className="pi-settings-title" htmlFor="setting-metrics-host">{t("settings.debug.listen")}</label>
        <TextInput id="setting-metrics-host" aria-label={t("settings.debug.host")} size="xs" w={150} spellCheck={false} value={host} disabled={!view || saving}
          onChange={(event) => setHost(event.currentTarget.value)} onBlur={commitHost} onKeyDown={(event) => { if (event.key === "Enter") commitHost(); }} />
      </div>
    </div>
    {recording && !active && <InlineAlert id="telemetry-error" role="alert" size="xs">{recording.error}</InlineAlert>}
    {!active && <ReplayBrowser apiRoot={api.root} />}
    {view?.url ? <Text id="metrics-url" size="xs" c="dimmed" className="pi-settings-copyable">{view.url}</Text> : null}
    {error ? <InlineAlert id="metrics-error" role="alert" size="xs">{error}</InlineAlert> : null}
  </section>;
}
