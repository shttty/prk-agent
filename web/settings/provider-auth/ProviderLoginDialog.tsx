import { useTranslation } from "react-i18next";
import { useContext, useEffect } from "react";
import type { PageApi } from "../../shell/page/page-types.ts";
import type { LoginRequest } from "./use-provider-login.ts";
import { Button, Group, Loader, Stack, Text } from "@mantine/core";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { SettingsEscapeHold } from "../dialog/settings-escape-context.ts";
import { useProviderLogin } from "./use-provider-login.ts";
import { LOGIN_ACTIVE, LOGIN_STATUS_TEXT } from "./provider-auth-constants.ts";
import { LoginEventList } from "./LoginEventList.tsx";
import { LoginPromptForm } from "./LoginPromptForm.tsx";

type ProviderLoginDialogProps = { api: PageApi; request: LoginRequest; onClose: () => void; onFinished: (status: string) => void };

/**
 * The interactive login over the settings dialog. Closing it leaves a running login on the Gateway (the provider row
 * reopens it); only 取消登录 stops it. Escape closes this dialog alone: the settings dialog under it holds its own.
 */
export function ProviderLoginDialog({ api, request, onClose, onFinished }: ProviderLoginDialogProps) {
  const { t } = useTranslation();
  const { snapshot, error, busy, respond, cancel, retry } = useProviderLogin(api, request, onFinished);
  const status = snapshot?.status;
  const active = status ? LOGIN_ACTIVE.has(status) : false;
  const holdEscape = useContext(SettingsEscapeHold);
  useEffect(() => { holdEscape(true); return () => holdEscape(false); }, [holdEscape]);
  return <Modal id="provider-login-dialog" opened onClose={onClose} centered size="lg" data-status={status ?? "starting"}
    title={<Stack gap={0}><Text fw={600}>{t("providerAuth.dialog.title", { provider: snapshot?.providerName ?? request.providerName })}</Text>
      <Text size="xs" c="dimmed" id="provider-login-status">{status ? t(LOGIN_STATUS_TEXT[status]) : t("providerAuth.dialog.starting")}{snapshot ? ` · ${snapshot.type === "oauth" ? "OAuth" : "API Key"}` : ""}</Text></Stack>}
    closeButtonProps={{ "aria-label": t("providerAuth.dialog.closeLabel") }}>
    <Stack gap="md">
      {!snapshot && !error ? <Group gap="xs"><Loader size="xs" /><Text size="sm" c="dimmed">{t("providerAuth.dialog.loading")}</Text></Group> : null}
      {snapshot ? <LoginEventList events={snapshot.events} /> : null}
      {snapshot?.prompt ? <LoginPromptForm key={snapshot.prompt.promptId} prompt={snapshot.prompt} busy={busy} onSubmit={(promptId, value) => void respond(promptId, value)} /> : null}
      {status === "running" && !snapshot?.prompt ? <Group gap="xs"><Loader size="xs" /><Text size="sm" c="dimmed">{t("providerAuth.dialog.waiting")}</Text></Group> : null}
      {status === "succeeded" ? <Text size="sm" id="provider-login-result" data-result="succeeded">{t("providerAuth.dialog.success")}</Text> : null}
      {status === "succeeded" && snapshot?.catalogWarning ? <InlineAlert color="yellow" id="provider-login-warning">{t("providerAuth.dialog.warning", { catalogWarning: snapshot.catalogWarning })}</InlineAlert> : null}
      {status === "failed" ? <InlineAlert id="provider-login-result" data-result="failed">{snapshot?.error || t("providerAuth.dialog.failure")}</InlineAlert> : null}
      {status === "cancelled" ? <Text size="sm" c="dimmed" id="provider-login-result" data-result="cancelled">{t("providerAuth.dialog.cancelled")}</Text> : null}
      {error ? <InlineAlert id="provider-login-error">{error}</InlineAlert> : null}
      <Group justify="flex-end" gap="xs">
        {active ? <Button variant="default" size="compact-sm" data-action="cancel-login" disabled={busy} onClick={() => void cancel()}>{t("providerAuth.dialog.cancel")}</Button> : null}
        {snapshot && (status === "failed" || status === "cancelled") ? <Button variant="default" size="compact-sm" data-action="retry-login" onClick={() => retry(snapshot.type)}>{t("providerAuth.dialog.retry")}</Button> : null}
        {active ? null : <Button size="compact-sm" data-action="close-login" onClick={onClose}>{status === "succeeded" ? t("providerAuth.dialog.done") : t("providerAuth.dialog.close")}</Button>}
      </Group>
    </Stack>
  </Modal>;
}
