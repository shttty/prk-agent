import { useContext, useEffect } from "react";
import type { PageApi } from "../../shell/page/page-types.ts";
import type { LoginRequest } from "./use-provider-login.ts";
import { Button, Group, Loader, Modal, Stack, Text } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { SettingsEscapeHold } from "../dialog/settings-escape-context.ts";
import { useProviderLogin } from "./use-provider-login.ts";
import { LOGIN_ACTIVE, LOGIN_STATUS_TEXT } from "./provider-auth-constants.ts";
import { LoginEventList } from "./LoginEventList.tsx";
import { LoginPromptForm } from "./LoginPromptForm.tsx";

type ProviderLoginDialogProps = { api: PageApi; request: LoginRequest; onClose: () => void; onFinished: () => void };

/**
 * The interactive login over the settings dialog. Closing it leaves a running login on the Gateway (the provider row
 * reopens it); only 取消登录 stops it. Escape closes this dialog alone: the settings dialog under it holds its own.
 */
export function ProviderLoginDialog({ api, request, onClose, onFinished }: ProviderLoginDialogProps) {
  const { snapshot, error, busy, respond, cancel, retry } = useProviderLogin(api, request, onFinished);
  const status = snapshot?.status;
  const active = status ? LOGIN_ACTIVE.has(status) : false;
  const holdEscape = useContext(SettingsEscapeHold);
  useEffect(() => { holdEscape(true); return () => holdEscape(false); }, [holdEscape]);
  return <Modal id="provider-login-dialog" opened onClose={onClose} centered size="lg" data-status={status ?? "starting"}
    title={<Stack gap={0}><Text fw={600}>登录 {snapshot?.providerName ?? request.providerName}</Text>
      <Text size="xs" c="dimmed" id="provider-login-status">{status ? LOGIN_STATUS_TEXT[status] : "正在开始…"}{snapshot ? ` · ${snapshot.type === "oauth" ? "OAuth" : "API Key"}` : ""}</Text></Stack>}
    closeButtonProps={{ "aria-label": "关闭登录窗口" }}>
    <Stack gap="md">
      {!snapshot && !error ? <Group gap="xs"><Loader size="xs" /><Text size="sm" c="dimmed">正在开始登录…</Text></Group> : null}
      {snapshot ? <LoginEventList events={snapshot.events} /> : null}
      {snapshot?.prompt ? <LoginPromptForm key={snapshot.prompt.promptId} prompt={snapshot.prompt} busy={busy} onSubmit={(promptId, value) => void respond(promptId, value)} /> : null}
      {status === "running" && !snapshot?.prompt ? <Group gap="xs"><Loader size="xs" /><Text size="sm" c="dimmed">等待供应商响应…</Text></Group> : null}
      {status === "succeeded" ? <Text size="sm" id="provider-login-result" data-result="succeeded">已登录，模型列表会随之更新。</Text> : null}
      {status === "succeeded" && snapshot?.catalogWarning ? <InlineAlert color="yellow" id="provider-login-warning">凭据已保存，但模型目录没有刷新成功：{snapshot.catalogWarning}</InlineAlert> : null}
      {status === "failed" ? <InlineAlert id="provider-login-result" data-result="failed">{snapshot?.error || "登录失败。"}</InlineAlert> : null}
      {status === "cancelled" ? <Text size="sm" c="dimmed" id="provider-login-result" data-result="cancelled">登录已取消，没有保存凭据。</Text> : null}
      {error ? <InlineAlert id="provider-login-error">{error}</InlineAlert> : null}
      <Group justify="flex-end" gap="xs">
        {active ? <Button variant="default" size="compact-sm" data-action="cancel-login" disabled={busy} onClick={() => void cancel()}>取消登录</Button> : null}
        {snapshot && (status === "failed" || status === "cancelled") ? <Button variant="default" size="compact-sm" data-action="retry-login" onClick={() => retry(snapshot.type)}>重试</Button> : null}
        {active ? null : <Button size="compact-sm" data-action="close-login" onClick={onClose}>{status === "succeeded" ? "完成" : "关闭"}</Button>}
      </Group>
    </Stack>
  </Modal>;
}
