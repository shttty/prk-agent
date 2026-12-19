import { useTranslation } from "react-i18next";
import type { WorkbenchState } from "../page-types.ts";
import type { PublicExecutionTarget } from "../../../../src/gateway/wire/web-types.ts";
import type { LayoutCodeContext } from "../../layout/layout-types.ts";
import type { DialogState, PageActions } from "../page-types.ts";
import { memo } from "react";
import { Modal } from "../../../design-system/overlay/Modal.tsx";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.js";
import Management from "../../../sessions/dialogs/SessionDialogs.jsx";
import { dialogRequest } from "../../../sessions/dialogs/dialog-request.ts";
import { SessionSettingsDialog } from "../../../sessions/details/SessionSettingsDialog.tsx";
import CapabilitiesPanel from "../../../settings/capabilities/CapabilitiesPanel.tsx";
import { InstanceSettings } from "../../../instances/settings/InstanceSettings.jsx";
import SettingsDialog from "../../../settings/dialog/SettingsDialog.tsx";
type AppDialogsProps = {
  dialog: DialogState | null; dialogMatches: boolean; dialogSerial: number; actions: PageActions; dialogActions: PageActions; mobile: boolean;
  onCloseDialog: () => void; settingsOpen: boolean; settingsSection: string | null; onCloseSettings: () => void; onReset: () => void; layoutContext: () => LayoutCodeContext;
};

/**
 * The page's dialogs: session management, 会话设置, session tools/Skills, instance settings and the settings window.
 * `dialog` is the open session/instance dialog (`dialogMatches`: it belongs to the selected session).
 */
export const AppDialogs = memo(function AppDialogs({ dialog, dialogMatches, dialogSerial, actions, dialogActions, mobile, onCloseDialog, settingsOpen, settingsSection, onCloseSettings, onReset, layoutContext }: AppDialogsProps) {
  const { t } = useTranslation();
  const toolsDialog = dialogMatches && dialog && (dialog.type === "tools" || dialog.type === "skills") ? dialog : null;
  const instance = dialog?.type === "instance" ? dialog : null;
  const instanceLabel = useWorkbench((state: WorkbenchState) => state.targets.find((target: PublicExecutionTarget) => target.id === dialog?.targetName)?.label);
  const settingsProps = { actions, sessionId: dialog?.sessionId ?? "", opened: dialogMatches && dialog?.type === "settings", onClose: onCloseDialog };
  return <>
    <Management contentKey={dialogSerial} actions={dialogActions} dialog={dialogMatches ? dialogRequest(dialog) : null} mobile={mobile} onClose={onCloseDialog} />
    <SessionSettingsDialog {...settingsProps} />
    <Modal id="session-capabilities-dialog" opened={Boolean(toolsDialog)} onClose={onCloseDialog} title={dialog?.type === "skills" ? t("shell.dialog.skills") : t("shell.dialog.tools")} size="min(1000px, 94vw)" fullScreen={mobile} centered closeButtonProps={{ id: "close-session-capabilities", "aria-label": t("shell.dialog.closeTools") }}>
      {toolsDialog?.sessionId ? <SessionCapabilities key={`${toolsDialog.sessionId}:${toolsDialog.type}`} kind={toolsDialog.type === "skills" ? "skills" : "tools"} sessionId={toolsDialog.sessionId} actions={actions} mobile={mobile} /> : null}
    </Modal>
    <Modal id="instance-settings-dialog" opened={Boolean(instance)} onClose={onCloseDialog} title={instanceLabel || ""} size="min(1000px, 94vw)" fullScreen={mobile} centered closeButtonProps={{ id: "close-instance-settings", "aria-label": t("shell.dialog.closeInstance") }}>
      {instance?.targetName ? <InstanceSettings key={instance.targetName} actions={actions} id={instance.targetName} mobile={mobile} onClose={onCloseDialog} onBack={undefined} /> : null}
    </Modal>
    <SettingsDialog opened={settingsOpen} onClose={onCloseSettings} fullScreen={mobile} initialSection={settingsSection} actions={actions} onReset={onReset} layoutContext={layoutContext} />
  </>;
});

function SessionCapabilities({ kind, sessionId, actions, mobile }: { kind: "tools" | "skills"; sessionId: string; actions: PageActions; mobile: boolean }) {
  const sessionKey = useWorkbench((state: WorkbenchState) => `${sessionId}:${state.session.streamId || ""}:${state.session.snapshot?.sessionId}`);
  const localTools = useWorkbench((state: WorkbenchState) => state.session.nativeCatalog?.value?.target?.current?.localTools);
  return <CapabilitiesPanel kind={kind} actions={actions} session mobile={mobile} sessionKey={sessionKey} localTools={localTools} />;
}
