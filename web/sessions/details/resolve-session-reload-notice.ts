import type { SessionRow } from "../../workbench/store/store-types.ts";

type ReloadNoticeInput = {
  sessionRow: SessionRow | undefined;
  snapshotRequiresReload: boolean | undefined;
  snapshotState: string | undefined;
  connection: string;
  nativePending: boolean;
};

type ReloadNoticeState = {
  visible: boolean;
  canReload: boolean;
  background: boolean;
};

/** Pure view state for the quiet pending-reload notice inside 会话设置. */
export function resolveSessionReloadNotice({
  sessionRow,
  snapshotRequiresReload,
  snapshotState,
  connection,
  nativePending,
}: ReloadNoticeInput): ReloadNoticeState {
  const status = snapshotState || sessionRow?.state;
  if (!sessionRow || sessionRow.state === "closed" || status === "closed") {
    return { visible: false, canReload: false, background: false };
  }
  if (!sessionRow.requiresReload && !snapshotRequiresReload) {
    return { visible: false, canReload: false, background: false };
  }
  return {
    visible: true,
    canReload: connection === "connected" && status === "idle" && !nativePending,
    background: status === "background",
  };
}
