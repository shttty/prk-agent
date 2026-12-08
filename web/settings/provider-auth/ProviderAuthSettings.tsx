import type { PageApi } from "../../shell/page/page-types.ts";
import type { LoginRequest } from "./use-provider-login.ts";
import { useState } from "react";
import { ActionIcon, Group, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { IconRefresh, IconSearch } from "@tabler/icons-react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { useProviderAuthList } from "./use-provider-auth-list.ts";
import { filterProviders } from "./filter-providers.ts";
import { ProviderAuthRow } from "./ProviderAuthRow.tsx";
import { ProviderLoginDialog } from "./ProviderLoginDialog.tsx";
import "./provider-auth.css";

type ProviderAuthSettingsProps = { api: PageApi };

/** 设置 → 账号登录: model providers with their redacted credential state, and the logins and logouts they offer. */
export default function ProviderAuthSettings({ api }: ProviderAuthSettingsProps) {
  const { providers, loading, waiting, error, notice, pending, load, logout } = useProviderAuthList(api);
  const [query, setQuery] = useState("");
  const [login, setLogin] = useState<LoginRequest | null>(null);
  const shown = providers ? filterProviders(providers, query) : [];
  return <Stack gap="md" id="provider-auth-settings" data-loading={loading ? "true" : undefined}>
    <Text size="xs" c="dimmed">凭据由 Pi 保存在本机，页面只显示来源，不显示内容。登录或退出后模型列表自动更新。</Text>
    <Group gap="xs" wrap="nowrap">
      <TextInput flex={1} size="sm" leftSection={<IconSearch size={14} />} placeholder="按名称或 ID 筛选" data-action="filter-providers" value={query} onChange={(event) => setQuery(event.currentTarget.value)} aria-label="筛选供应商" />
      <Tooltip label="刷新"><ActionIcon variant="subtle" color="gray" size="lg" data-action="refresh-providers" aria-label="刷新" loading={loading} onClick={() => void load()}><IconRefresh size={16} /></ActionIcon></Tooltip>
    </Group>
    {error ? <InlineAlert id="provider-auth-error">{error}</InlineAlert> : null}
    {notice ? <InlineAlert color="yellow" id="provider-auth-notice">{notice}</InlineAlert> : null}
    {waiting && !providers ? <Text size="sm" c="dimmed">等待连接 Gateway…</Text> : null}
    {providers && !shown.length ? <Text size="sm" c="dimmed">{providers.length ? "没有匹配的供应商。" : "没有可登录的供应商。"}</Text> : null}
    <div className="provider-auth-list">
      {shown.map((entry) => <ProviderAuthRow key={entry.id} entry={entry} pending={pending === entry.id}
        onLogin={(type) => setLogin({ providerId: entry.id, providerName: entry.name, type })}
        onResume={(loginId) => setLogin({ providerId: entry.id, providerName: entry.name, loginId })}
        onLogout={() => void logout(entry.id)} />)}
    </div>
    {login ? <ProviderLoginDialog api={api} request={login} onClose={() => { setLogin(null); void load(); }} onFinished={() => void load()} /> : null}
  </Stack>;
}
