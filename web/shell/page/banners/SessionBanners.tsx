import type { WorkbenchState } from "../page-types.ts";
import { memo } from "react";
import { useState } from "react";
import { Alert } from "@mantine/core";
import { Text } from "@mantine/core";
import { Button } from "@mantine/core";
import { Group } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { IconAlertCircle } from "@tabler/icons-react";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.js";
import { selectedListedRow } from "../../../workbench/payloads/selected-listed-row.ts";
import type { PublicExecutionTarget } from "../../../../src/gateway/wire/web-types.ts";
import type { PageActions } from "../page-types.ts";
import BannerRow from "./BannerRow.tsx";
import BannerStack from "./BannerStack.tsx";
import { formatBytes } from "../../../monitor/readings/format-bytes.js";
/**
 * Session banners over the top of the conversation column (the empty view when there is no session): connection,
 * error, model fallback, native catalog, environment preparation, failed start and pending reload. They never move the transcript or the composer. The fold
 * applies to the session it was folded in only (memory only; another session starts unfolded).
 */
type SessionBannersProps = { actions: PageActions; onBottom: (bottom: number) => void };

export const SessionBanners = memo(function SessionBanners({ actions, onBottom }: SessionBannersProps) {
  const sessionRow = useWorkbench(selectedListedRow);
  const status = useWorkbench((state: WorkbenchState) => state.session.snapshot?.state || selectedListedRow(state)?.state);
  const notice = useWorkbench((state: WorkbenchState) => state.session.banner);
  const error = useWorkbench((state: WorkbenchState) => state.session.error);
  const catalogError = useWorkbench((state: WorkbenchState) => state.session.nativeCatalog.error);
  const disconnected = useWorkbench((state: WorkbenchState) => state.session.connection === "disconnected");
  const connected = useWorkbench((state: WorkbenchState) => state.session.connection === "connected");
  const sending = useWorkbench((state: WorkbenchState) => state.session.pending.has("sending"));
  const nativePending = useWorkbench((state: WorkbenchState) => state.session.pending.has("nativeActionPending"));
  const snapshotRequiresReload = useWorkbench((state: WorkbenchState) => state.session.snapshot?.requiresReload);
  const modelFallback = useWorkbench((state: WorkbenchState) => state.session.snapshot?.modelFallback);
  // The session's instance is being deployed (a create, wake or reload waits for it): the Gateway's own progress.
  const environment = useWorkbench((state: WorkbenchState) => state.targets.find((target: PublicExecutionTarget) => target.id === selectedListedRow(state)?.target)?.environment);
  const scope = useWorkbench((state: WorkbenchState) => `${state.selectedSessionId ?? ""}:${state.session.snapshot?.sessionId ?? ""}`);
  const [foldedFor, setFoldedFor] = useState<string | null>(null);
  const closed = sessionRow?.state === "closed";
  // No runtime and its last start failed; the next message tries again.
  const unavailable = Boolean(sessionRow && (status === "unavailable" || sessionRow.state === "unavailable"));
  const liveView = Boolean(sessionRow && !closed && !unavailable && status !== "closed");
  const connectionBanner = Boolean(notice?.connection);
  const connectionFailed = liveView && (disconnected || (connectionBanner && notice?.tone === "error"));
  const retryingConnection = notice?.connection === "workbench"
    ? notice.tone !== "error"
    : notice?.connection === "session" && !disconnected && notice.tone !== "error";
  const banner = notice?.text || (connectionFailed ? "连接已断开。" : "");
  // Startup failures still need a reason. Operation outcomes belong only at the transcript end;
  // a plain closed session keeps its existing reconnect/retarget controls in the menu and topbar.
  const showUnavailable = unavailable && notice?.kind !== "send-rejected";
  const retry = (connectionFailed || connectionBanner) ? <Button id="retry-connection" variant="default" size="xs" disabled={sending} onClick={() => void actions.reconnect({ force: true })}>{retryingConnection ? "立即重连" : "重试连接"}</Button> : null;
  const reload = <Button id="reload-capabilities" size="compact-xs" variant="default" disabled={!connected || status !== "idle" || nativePending} onClick={() => void actions.executeNativeAction("reload", {}, { transcript: false })}>重载</Button>;
  const items = [
    banner ? <Alert key="connection" id="connection-banner" data-kind={notice?.kind} data-stage={notice?.stage} data-code={notice?.code} data-submitted={notice?.submitted === undefined ? undefined : String(notice.submitted)} color={notice?.tone === "error" ? "red" : "gray"} icon={<IconInfoCircle size={18} />} role="status" withCloseButton={Boolean(error)} closeButtonLabel="关闭错误提示" onClose={actions.clearError}>
      <BannerRow actions={retry}>
        {error ? <><Text size="sm" fw={700}>{banner}</Text><div id="chat-error" role="alert"><Text size="sm">{error}</Text></div></> : <Text size="sm">{banner}</Text>}
        {notice?.detail ? <details className="pi-banner-detail"><summary>详情</summary><pre>{notice.detail}</pre></details> : null}
      </BannerRow>
    </Alert> : error ? <Alert key="error" id={sessionRow ? "chat-error" : "notice"} data-testid={sessionRow ? undefined : "global-error"} color="red" icon={<IconAlertCircle size={18} />} role="alert" withCloseButton closeButtonLabel="关闭错误提示" onClose={actions.clearError}>{error}</Alert> : null,
    sessionRow && modelFallback ? <Alert key="model-fallback" id="model-fallback-banner" className="shell-alert" data-previous-model={modelFallback.previousModel} data-model={modelFallback.model} data-reason={modelFallback.reason} color="gray" icon={<IconInfoCircle size={18} />} role="status">
      <Text size="sm">{modelFallback.reason}</Text>
      <Group gap="xs" mt="xs">
        <Button id="select-available-model" size="compact-xs" variant="default" disabled={!connected || nativePending} onClick={() => { const select = document.getElementById("chat-model-select"); select?.focus(); select?.click(); }}>选择模型</Button>
        <Button id="acknowledge-model-fallback" size="compact-xs" variant="subtle" color="gray" disabled={!connected || nativePending} onClick={() => void actions.executeNativeAction("acknowledge-model-fallback", {}, { transcript: false })}>确认</Button>
      </Group>
    </Alert> : null,
    sessionRow && environment && ["checking", "transferring"].includes(environment.status) ? <Alert key="environment" id="environment-banner" data-environment-status={environment.status} data-percent={environment.percent} color="gray" icon={<IconInfoCircle size={18} />} role="status">
      <Text size="sm">正在准备环境…{environment.status === "transferring" && environment.totalBytes > 0 ? ` ${formatBytes(environment.transferredBytes)} / ${formatBytes(environment.totalBytes)} · ${Math.floor(environment.percent)}%` : ""}</Text>
    </Alert> : null,
    sessionRow && catalogError ? <Alert key="catalog" color="yellow" icon={<IconInfoCircle size={18} />} role="status">原生能力目录不可用：{catalogError}</Alert> : null,
    sessionRow && showUnavailable ? <Alert key="recovery" id="recovery-controls" data-kind="unavailable" color="yellow" icon={<IconInfoCircle size={18} />} role="status">
      <Text size="sm" id="recovery-status">无法启动。{sessionRow.recovery?.message ? ` ${sessionRow.recovery.message}` : ""}</Text>
    </Alert> : null,
    sessionRow && (sessionRow.requiresReload || snapshotRequiresReload) ? <Alert key="reload" color="gray" icon={<IconInfoCircle size={18} />} data-requires-reload="true" role="status">
      <BannerRow actions={reload}><Text size="sm">会话资源有更新，重载会话后生效（可能丢失缓存命中）。{status === "background" ? "等后台任务结束后可重载。" : null}</Text></BannerRow>
    </Alert> : null,
  ].filter((item) => item !== null);
  // Another session never inherits a fold: drop it during this render, before anything is drawn from it.
  if (foldedFor !== null && foldedFor !== scope) setFoldedFor(null);
  const folded = foldedFor === scope;
  return <BannerStack items={items} collapsed={folded} onToggle={() => setFoldedFor(folded ? null : scope)} onBottom={onBottom} />;
});
