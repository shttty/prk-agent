import { useTranslation } from "react-i18next";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { transcriptSnapshot } from "../../workbench/subscription/transcript-snapshot.ts";
import { selectedListedRow } from "../../workbench/payloads/selected-listed-row.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";

/** 本机工具 (local session) / 原生工具 (remote session): one switch, native action `local-tools`.
 * Permissions switch immediately and declarations apply on the next request without reloading. */
type LocalToolsSettingProps = { actions: WorkbenchActions; blocked: boolean };

export function LocalToolsSetting({ actions, blocked }: LocalToolsSettingProps) {
  const { t } = useTranslation();
  const local = useWorkbench((state) => state.session.nativeCatalog.value?.target.local
    ?? state.targets.find((target) => target.id === selectedListedRow(state)?.target)?.local);
  const localTools = useWorkbench((state) => transcriptSnapshot(state)?.localTools);
  const action = useWorkbench((state) => state.session.nativeCatalog.value?.actions.find((item) => item.name === "local-tools"));
  if (local === undefined) return null;
  return <PrkSwitch
    id="chat-local-tools"
    data-local={local ? "true" : "false"}
    className="pi-local-tools"
    label={local ? t("sessionDetails.localToolsSetting.local") : t("sessionDetails.localToolsSetting.native")}
    description={t("sessionDetails.localToolsSetting.hint")}
    checked={localTools === true}
    disabled={blocked || !action || action.enabled === false}
    onChange={(event) => void actions.executeNativeAction("local-tools", { enabled: event.currentTarget.checked }, { transcript: false })}
  />;
}
