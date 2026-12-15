import { errorMessage } from "../../../workbench/store/requests/error-message.ts";
import type { WorkbenchState } from "../page-types.ts";
import { memo } from "react";
import { useState } from "react";
import { Alert } from "@mantine/core";
import { Text } from "@mantine/core";
import { Button } from "@mantine/core";
import { Group } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { IconAlertCircle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.js";
import { selectedListedRow } from "../../../workbench/payloads/selected-listed-row.ts";
import type { PublicExecutionTarget } from "../../../../src/gateway/wire/web-types.ts";
import type { PageActions } from "../page-types.ts";
import BannerRow from "./BannerRow.tsx";
import BannerStack from "./BannerStack.tsx";
import ReconnectCountdown from "./ReconnectCountdown.tsx";
import { formatBytes } from "../../../monitor/readings/format-bytes.js";
/**
 * Session banners over the top of the conversation column (the empty view when there is no session): connection,
 * error, model fallback, native catalog, environment preparation and failed start. They never move the transcript or the composer. The fold
 * applies to the session it was folded in only (memory only; another session starts unfolded).
 */
type SessionBannersProps = { actions: PageActions; onBottom: (bottom: number) => void };

export const SessionBanners = memo(function SessionBanners({ actions, onBottom }: SessionBannersProps) {
  const { t } = useTranslation();
  const sessionRow = useWorkbench(selectedListedRow);
  const status = useWorkbench((state: WorkbenchState) => state.session.snapshot?.state || selectedListedRow(state)?.state);
  const notice = useWorkbench((state: WorkbenchState) => state.session.banner);
  const error = useWorkbench((state: WorkbenchState) => state.session.error);
  const catalogError = useWorkbench((state: WorkbenchState) => state.session.nativeCatalog.error);
  const disconnected = useWorkbench((state: WorkbenchState) => state.session.connection === "disconnected");
  const connected = useWorkbench((state: WorkbenchState) => state.session.connection === "connected");
  const sending = useWorkbench((state: WorkbenchState) => state.session.pending.has("sending"));
  const nativePending = useWorkbench((state: WorkbenchState) => state.session.pending.has("nativeActionPending"));
  const modelFallback = useWorkbench((state: WorkbenchState) => state.session.snapshot?.modelFallback);
  const fallbackText = modelFallback && t("banners.modelFallback.notice", modelFallback);
  // The session's instance is being deployed (a create, wake or reload waits for it): the Gateway's own progress.
  const environment = useWorkbench((state: WorkbenchState) => state.targets.find((target: PublicExecutionTarget) => target.id === selectedListedRow(state)?.target)?.environment);
  const scope = useWorkbench((state: WorkbenchState) => `${state.selectedSessionId ?? ""}:${state.session.snapshot?.sessionId ?? ""}`);
  const linkLost = useWorkbench((state: WorkbenchState) => state.linkLost);
  const [foldedFor, setFoldedFor] = useState<string | null>(null);
  const closed = sessionRow?.state === "closed";
  // No runtime and its last start failed; the next message tries again.
  const unavailable = Boolean(sessionRow && (status === "unavailable" || sessionRow.state === "unavailable"));
  const liveView = Boolean(sessionRow && !closed && !unavailable && status !== "closed");
  const connectionFailed = liveView && disconnected;
  const banner = notice?.text || (connectionFailed ? t("connection.lost.notice") : "");
  // Startup failures still need a reason. Operation outcomes belong only at the transcript end;
  // a plain closed session keeps its existing reconnect/retarget controls in the menu and topbar.
  const showUnavailable = unavailable && notice?.kind !== "send-rejected";
  const retry = connectionFailed ? <Button id="retry-connection" variant="default" size="xs" disabled={sending} onClick={() => void actions.reconnect({ force: true })}>{t("connection.reconnect.now")}</Button> : null;
  const items = [
    // A lost link is its own banner, so outcome notices (a failed send) never hide it.
    linkLost ? <Alert key="link" id="link-lost-banner" data-link={linkLost} color="gray" icon={<IconInfoCircle size={18} />} role="status">
      <BannerRow actions={<Button id="reconnect-now" variant="default" size="xs" disabled={sending} onClick={() => void actions.reconnect({ force: true })}>{t("connection.reconnect.now")}</Button>}>
        <Text size="sm"><ReconnectCountdown label={linkLost === "workbench" ? t("connection.lost.workbench") : t("connection.lost.session")} /></Text>
      </BannerRow>
    </Alert> : null,
    banner ? <Alert key="connection" id="connection-banner" data-kind={notice?.kind} data-stage={notice?.stage} data-code={notice?.code} data-submitted={notice?.submitted === undefined ? undefined : String(notice.submitted)} color={notice?.tone === "error" ? "red" : "gray"} icon={<IconInfoCircle size={18} />} role="status" withCloseButton={Boolean(error)} closeButtonLabel={t("banners.closeError")} onClose={actions.clearError}>
      <BannerRow actions={retry}>
        {error ? <><Text size="sm" fw={700}>{banner}</Text><div id="chat-error" role="alert"><Text size="sm">{error}</Text></div></> : <Text size="sm">{banner}</Text>}
        {notice?.detail ? <details className="pi-banner-detail"><summary>{t("banners.detail")}</summary><pre>{notice.detail}</pre></details> : null}
      </BannerRow>
    </Alert> : error ? <Alert key="error" id={sessionRow ? "chat-error" : "notice"} data-testid={sessionRow ? undefined : "global-error"} color="red" icon={<IconAlertCircle size={18} />} role="alert" withCloseButton closeButtonLabel={t("banners.closeError")} onClose={actions.clearError}>{error}</Alert> : null,
    sessionRow && modelFallback ? <Alert key="model-fallback" id="model-fallback-banner" className="shell-alert" data-previous-model={modelFallback.previousModel} data-model={modelFallback.model} data-reason={fallbackText} color="gray" icon={<IconInfoCircle size={18} />} role="status">
      <Text size="sm">{fallbackText}</Text>
      <Group gap="xs" mt="xs">
        <Button id="select-available-model" size="compact-xs" variant="default" disabled={!connected || nativePending} onClick={() => { const select = document.getElementById("chat-model-select"); select?.focus(); select?.click(); }}>{t("banners.modelFallback.choose")}</Button>
        <Button id="acknowledge-model-fallback" size="compact-xs" variant="subtle" color="gray" disabled={!connected || nativePending} onClick={() => void actions.executeNativeAction("acknowledge-model-fallback", {}, { transcript: false })}>{t("banners.modelFallback.acknowledge")}</Button>
      </Group>
    </Alert> : null,
    sessionRow && environment && ["checking", "transferring"].includes(environment.status) ? <Alert key="environment" id="environment-banner" data-environment-status={environment.status} data-percent={environment.percent} color="gray" icon={<IconInfoCircle size={18} />} role="status">
      <Text size="sm">{environment.status === "transferring" && environment.totalBytes > 0 ? t("banners.environment.transferring", { transferred: formatBytes(environment.transferredBytes), total: formatBytes(environment.totalBytes), percent: Math.floor(environment.percent) }) : t("banners.environment.preparing")}</Text>
    </Alert> : null,
    sessionRow && catalogError ? <Alert key="catalog" color="yellow" icon={<IconInfoCircle size={18} />} role="status">{t("banners.catalogUnavailable", { error: catalogError })}</Alert> : null,
    sessionRow && showUnavailable ? <Alert key="recovery" id="recovery-controls" data-kind="unavailable" color="yellow" icon={<IconInfoCircle size={18} />} role="status">
      <Text size="sm" id="recovery-status">{sessionRow.recovery?.message ? t("banners.startFailedWithReason", { reason: errorMessage(sessionRow.recovery) }) : t("banners.startFailed")}</Text>
    </Alert> : null,
  ].filter((item) => item !== null);
  // Another session never inherits a fold: drop it during this render, before anything is drawn from it.
  if (foldedFor !== null && foldedFor !== scope) setFoldedFor(null);
  const folded = foldedFor === scope;
  return <BannerStack items={items} collapsed={folded} onToggle={() => setFoldedFor(folded ? null : scope)} onBottom={onBottom} />;
});
