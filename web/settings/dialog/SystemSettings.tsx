import type { PageActions } from "../../shell/page/page-types.ts";
import GatewayRestartSettings from "../gateway-restart/GatewayRestartSettings.tsx";
import { AuthLogoutSetting } from "./AuthLogoutSetting.tsx";
import { DebugSettings } from "./DebugSettings.tsx";
import { KernelExecutionSetting } from "./KernelExecutionSetting.tsx";

type SystemSettingsProps = {
  gatewayRestartUnit: string | null | undefined;
  authEnabled: boolean;
  actions: PageActions;
};

export function SystemSettings({ gatewayRestartUnit, authEnabled, actions }: SystemSettingsProps) {
  return <div className="pi-settings-body">
    <KernelExecutionSetting api={actions.api} />
    <DebugSettings api={actions.api} />
    <GatewayRestartSettings unit={gatewayRestartUnit} api={actions.api} />
    <AuthLogoutSetting enabled={authEnabled} api={actions.api} />
  </div>;
}
