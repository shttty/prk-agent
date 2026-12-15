import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Alert, Button, Flex, Text } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import type { WorkbenchState } from "../../workbench/store/store-types.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import { resolveSessionReloadNotice } from "./resolve-session-reload-notice.ts";

type SessionReloadNoticeProps = { actions: WorkbenchActions; sessionId: string };

/** Quiet pending-reload notice inside 会话设置; triggers the existing idle-only `reload` native action. */
export function SessionReloadNotice({ actions, sessionId }: SessionReloadNoticeProps) {
  const { t } = useTranslation();
  const [reloading, setReloading] = useState(false);
  const sessionRow = useWorkbench((state: WorkbenchState) => state.sessions.get(sessionId));
  const snapshotRequiresReload = useWorkbench((state: WorkbenchState) =>
    state.session.snapshot?.sessionId === sessionId ? state.session.snapshot.requiresReload : undefined,
  );
  const snapshotState = useWorkbench((state: WorkbenchState) =>
    state.session.snapshot?.sessionId === sessionId ? state.session.snapshot.state : undefined,
  );
  const connection = useWorkbench((state: WorkbenchState) => state.session.connection);
  const nativePending = useWorkbench((state: WorkbenchState) => state.session.pending.has("nativeActionPending"));
  const notice = resolveSessionReloadNotice({
    sessionRow,
    snapshotRequiresReload,
    snapshotState,
    connection,
    nativePending,
  });
  if (!notice.visible) return null;
  const reload = async () => {
    setReloading(true);
    try {
      await actions.executeNativeAction("reload", {}, { transcript: false });
    } finally {
      setReloading(false);
    }
  };
  return <Alert id="session-reload-notice" color="gray" variant="light" icon={<IconInfoCircle size={18} />} data-requires-reload="true" role="status">
    <Flex justify="space-between" align="center" gap="sm" wrap="wrap">
      <Text size="sm" flex="1 1 220px" miw={0}>
        {t("sessionDetails.sessionReloadNotice.pending")}{notice.background ? t("sessionDetails.sessionReloadNotice.background") : null}
      </Text>
      <Button id="reload-capabilities" size="compact-xs" variant="default" disabled={!notice.canReload || reloading} loading={reloading} onClick={() => void reload()}>
        {t("sessionDetails.sessionReloadNotice.reload")}
      </Button>
    </Flex>
  </Alert>;
}
