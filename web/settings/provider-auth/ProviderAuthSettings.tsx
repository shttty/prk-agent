import { useTranslation } from "react-i18next";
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

/** 设置 → 模型源: model providers with their redacted credential state, and the logins and logouts they offer. */
export default function ProviderAuthSettings({ api }: ProviderAuthSettingsProps) {
  const { t } = useTranslation();
  const { providers, loading, waiting, error, notice, pending, load, logout } = useProviderAuthList(api);
  const [query, setQuery] = useState("");
  const [login, setLogin] = useState<LoginRequest | null>(null);
  const shown = providers ? filterProviders(providers, query) : [];
  return <Stack gap="md" id="provider-auth-settings" data-loading={loading ? "true" : undefined}>
    <Text size="xs" c="dimmed">{t("providerAuth.settings.description")}</Text>
    <Group gap="xs" wrap="nowrap">
      <TextInput flex={1} size="sm" leftSection={<IconSearch size={14} />} placeholder={t("providerAuth.settings.placeholder")} data-action="filter-providers" value={query} onChange={(event) => setQuery(event.currentTarget.value)} aria-label={t("providerAuth.settings.filter")} />
      <Tooltip label={t("providerAuth.settings.refresh")}><ActionIcon variant="subtle" color="gray" size="lg" data-action="refresh-providers" aria-label={t("providerAuth.settings.refreshLabel")} loading={loading} onClick={() => void load()}><IconRefresh size={16} /></ActionIcon></Tooltip>
    </Group>
    {error ? <InlineAlert id="provider-auth-error">{error}</InlineAlert> : null}
    {notice ? <InlineAlert color="yellow" id="provider-auth-notice">{notice}</InlineAlert> : null}
    {waiting && !providers ? <Text size="sm" c="dimmed">{t("providerAuth.settings.waiting")}</Text> : null}
    {providers && !shown.length ? <Text size="sm" c="dimmed">{providers.length ? t("providerAuth.settings.noMatch") : t("providerAuth.settings.empty")}</Text> : null}
    <div className="provider-auth-list">
      {shown.map((entry) => <ProviderAuthRow key={entry.id} entry={entry} pending={pending === entry.id}
        onLogin={(type) => setLogin({ providerId: entry.id, providerName: entry.name, type })}
        onResume={(loginId) => setLogin({ providerId: entry.id, providerName: entry.name, loginId })}
        onLogout={() => void logout(entry.id)} />)}
    </div>
    {login ? <ProviderLoginDialog api={api} request={login} onClose={() => { setLogin(null); void load(); }} onFinished={() => void load()} /> : null}
  </Stack>;
}
