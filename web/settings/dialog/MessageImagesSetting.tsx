import { useTranslation } from "react-i18next";
import type { WorkbenchState } from "../../shell/page/page-types.ts";
import { IconPhoto } from "@tabler/icons-react";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";

export function MessageImagesSetting({ setShowImages }: { setShowImages: (enabled: boolean) => void }) {
  const { t } = useTranslation();
  const enabled = useWorkbench((state: WorkbenchState) => state.showImages);
  return <div className="pi-settings-row is-static">
    <span className="pi-settings-icon" aria-hidden="true"><IconPhoto size={16} stroke={1.7} /></span>
    <label className="pi-settings-title" htmlFor="setting-show-message-images">{t("settings.images.label")}</label>
    <PrkSwitch id="setting-show-message-images" checked={enabled} onChange={(event) => setShowImages(event.currentTarget.checked)} />
  </div>;
}
