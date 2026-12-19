import { useTranslation } from "react-i18next";
import { memo, Fragment, type ReactNode } from "react";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import type { SessionRow } from "../../workbench/store/store-types.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import { ArchiveConfirmation } from "./ArchiveConfirmation.tsx";
import { ArchiveProjectConfirmation } from "./ArchiveProjectConfirmation.tsx";
import { CreateDialog } from "./CreateDialog.tsx";
import { DerivedSessionDialog } from "./DerivedSessionDialog.tsx";
import { ProjectDefaultsDialog } from "./ProjectDefaultsDialog.tsx";
import { ProjectDialog } from "./ProjectDialog.tsx";
import { ProjectMemoryDialog } from "./ProjectMemoryDialog.tsx";
import { RenameDialog } from "./RenameDialog.tsx";
import { RetargetDialog } from "./RetargetDialog.tsx";
import type { DialogRequest } from "./dialog-request-types.ts";
import { dialogTitle } from "./dialog-title.ts";
import "./dialogs.css";
import type { WorkbenchState } from "../../workbench/store/store-types.ts";

type SessionDialogsProps = { actions: WorkbenchActions; dialog: DialogRequest | null; mobile: boolean; onClose: () => void; contentKey: number | string };

function SessionDialogs({ actions, dialog, mobile, onClose, contentKey }: SessionDialogsProps) {
  const { t } = useTranslation();
  const type = dialog?.type;
  const sessionRow: SessionRow | undefined = useWorkbench((state: WorkbenchState) => (dialog?.targetName || state.selectedSessionId) ? state.sessions.get(dialog?.targetName || state.selectedSessionId || "") : undefined);
  const content = (): ReactNode => {
    if (!dialog) return null;
    const common = { actions, onClose, sessionRow };
    switch (dialog.type) {
      case "create-main":
      case "create": return <CreateDialog actions={actions} onClose={onClose} initialTarget={dialog.targetName} initialProject={dialog.project} main={dialog.type === "create-main"} />;
      case "create-project": return <ProjectDefaultsDialog actions={actions} onClose={onClose} />;
      case "project": return <ProjectDialog {...common} />;
      case "rename": return <RenameDialog {...common} />;
      case "rename-project": return <RenameDialog {...common} project={dialog.project} />;
      case "project-defaults": return <ProjectDefaultsDialog actions={actions} onClose={onClose} project={dialog.project} />;
      case "derivation": return <DerivedSessionDialog {...common} />;
      case "archive": return <ArchiveConfirmation {...common} />;
      case "archive-project": return <ArchiveProjectConfirmation actions={actions} onClose={onClose} project={dialog.project} />;
      case "project-memory": return <ProjectMemoryDialog actions={actions} project={dialog.project} />;
      case "retarget": return <RetargetDialog {...common} />;
      case "switch-cwd": return <RetargetDialog {...common} cwdOnly />;
    }
  };
  const wide = type === "archive" || type === "archive-project" || type === "project-memory";
  return <Modal.Stack><Modal stackId="session-management" id="management-dialog" data-kind={type} opened={Boolean(type)} onClose={onClose} closeButtonProps={{ "aria-label": t("sessionDialogs.sessionDialogs.close"), id: "close-management-dialog" }} title={dialogTitle(dialog)} fullScreen={mobile && type === "project-memory"} size={wide ? 540 : 460} className="management-modal"><Fragment key={contentKey}>{content()}</Fragment></Modal></Modal.Stack>;
}
export default memo(SessionDialogs);
