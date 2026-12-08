import type { ProviderAuthEntry, ProviderAuthType } from "../../../src/gateway/wire/web-types.ts";
import { useState } from "react";
import { Button, Group, Stack, Text } from "@mantine/core";
import { providerAuthStatus } from "./provider-auth-status.ts";

type ProviderAuthRowProps = {
  entry: ProviderAuthEntry; pending: boolean;
  onLogin: (type: ProviderAuthType) => void; onResume: (loginId: string) => void; onLogout: () => void;
};

/** One provider: name, ID and where its credential comes from, then the logins it offers. Logout asks once inline. */
export function ProviderAuthRow({ entry, pending, onLogin, onResume, onLogout }: ProviderAuthRowProps) {
  const [confirming, setConfirming] = useState(false);
  const status = providerAuthStatus(entry);
  const { oauth, apiKey } = entry.methods;
  const busy = pending || Boolean(entry.activeLoginId);
  return <div className="provider-auth-row" data-provider={entry.id} data-auth-state={status.state} data-login-active={entry.activeLoginId ? "true" : undefined}>
    <Group justify="space-between" align="flex-start" gap="xs">
      <Stack gap={0} miw={0} flex="1 1 200px">
        <Text size="sm" fw={500} truncate>{entry.name}</Text>
        <Text size="xs" c="dimmed" ff="monospace" truncate>{entry.id}</Text>
        <Text size="xs" c="dimmed" data-auth-status>{status.text}</Text>
      </Stack>
      <Group gap={6} justify="flex-end">
        {entry.activeLoginId ? <Button size="compact-xs" variant="light" color="gray" data-action="resume-login" onClick={() => onResume(entry.activeLoginId ?? "")}>查看登录进度</Button> : null}
        {oauth ? <Button size="compact-xs" variant="default" data-action="login-oauth" disabled={busy} onClick={() => onLogin("oauth")}>{oauth.loginLabel || "账号登录"}</Button> : null}
        {apiKey ? <Button size="compact-xs" variant="default" data-action="login-api-key" disabled={busy} onClick={() => onLogin("api_key")}>API Key 登录</Button> : null}
        {entry.canLogout && !confirming ? <Button size="compact-xs" variant="subtle" color="gray" data-action="logout" disabled={busy} onClick={() => setConfirming(true)}>退出登录</Button> : null}
      </Group>
    </Group>
    {confirming ? <Group className="provider-auth-confirm" gap="xs" justify="space-between" mt={8} data-confirm="logout">
      <Text size="xs" c="dimmed" flex="1 1 220px">只移除 Pi 保存的凭据；环境变量和 models.json 里的配置不受影响。</Text>
      <Group gap={6}>
        <Button size="compact-xs" variant="default" data-action="cancel-logout" onClick={() => setConfirming(false)}>取消</Button>
        <Button size="compact-xs" color="red" data-action="confirm-logout" loading={pending} onClick={() => { setConfirming(false); onLogout(); }}>退出登录</Button>
      </Group>
    </Group> : null}
  </div>;
}
