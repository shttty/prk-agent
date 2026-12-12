import type { PageApi } from "../../shell/page/page-types.ts";
import ThemeSettings from "../theme-library/ThemeSettings.tsx";
import { TerminalDisplaySettings } from "./TerminalDisplaySettings.tsx";
import { VisualEffectsSettings } from "./VisualEffectsSettings.tsx";

type AppearanceSettingsProps = {
  setShowImages: (enabled: boolean) => void;
  api: PageApi;
};

export function AppearanceSettings({ setShowImages, api }: AppearanceSettingsProps) {
  return <div className="pi-settings-body">
    <ThemeSettings api={api} />
    <VisualEffectsSettings setShowImages={setShowImages} />
    <TerminalDisplaySettings />
  </div>;
}
