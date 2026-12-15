import { useTranslation } from "react-i18next";
import type { PageApi } from "../../shell/page/page-types.ts";
import type { LoginRequest } from "./use-provider-login.ts";
import { useState } from "react";
import { ActionIcon, Button, Group, Stack, Text, TextInput, UnstyledButton } from "@mantine/core";
import { IconArrowLeft, IconChevronRight, IconPlus, IconRefresh, IconSearch } from "@tabler/icons-react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { useProviderAuthList } from "./use-provider-auth-list.ts";
import { filterProviders } from "./filter-providers.ts";
import { ProviderAuthRow } from "./ProviderAuthRow.tsx";
import { ProviderSourceForm } from "./ProviderSourceForm.tsx";
import ProviderModels from "../provider-models/ProviderModels.tsx";
import { ProviderLoginDialog } from "./ProviderLoginDialog.tsx";
import { providerAuthStatus } from "./provider-auth-status.ts";
import "./provider-auth.css";

type ProviderAuthSettingsProps = { api: PageApi };

export default function ProviderAuthSettings({ api }: ProviderAuthSettingsProps) {
  const { t } = useTranslation();
  const { providers, sourceApis, loading, waiting, error, notice, pending, load, logout } = useProviderAuthList(api);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState<"list" | "add" | "new" | { id: string }>("list");
  const [login, setLogin] = useState<LoginRequest | null>(null);
  const [message, setMessage] = useState("");
  const [managing, setManaging] = useState(false);
  const selected = typeof page === "object" ? providers?.find((item) => item.id === page.id) : undefined;
  const adding = page === "add";
  const shown = adding ? filterProviders((providers ?? []).filter((p) => !p.custom && (p.methods.apiKey || p.methods.oauth)), query)
    : selected ? [selected] : (providers ?? []).filter((p) => p.configured || p.custom || p.storedType);
  const back = () => { setPage(page === "new" ? "add" : "list"); setMessage(""); };
  return <>
    <div hidden={managing}><Stack gap="sm" id="provider-auth-settings" data-loading={loading ? "true" : undefined}>
    <Group gap="xs" wrap="nowrap">
      {page !== "list" && <ActionIcon variant="subtle" color="gray" data-action="provider-back" aria-label={t("providerAuth.settings.back")} onClick={back}><IconArrowLeft size={16} /></ActionIcon>}
      {page === "list" ? <Button size="compact-sm" data-action="add-provider" leftSection={<IconPlus size={14} />} onClick={() => { setQuery(""); setMessage(""); setPage("add"); }}>{t("providerAuth.settings.add")}</Button>
        : <Text fw={600} truncate>{selected?.name ?? (adding ? t("providerAuth.settings.addTitle") : t("providerAuth.settings.custom"))}</Text>}
      {(adding || page === "list") && <ActionIcon ml="auto" variant="subtle" color="gray" data-action="refresh-providers" aria-label={t("providerAuth.settings.refreshLabel")} loading={loading} onClick={() => void load()}><IconRefresh size={16} /></ActionIcon>}
    </Group>
    {error && <InlineAlert id="provider-auth-error">{error}</InlineAlert>}
    {(message || notice) && <InlineAlert color="yellow" id="provider-auth-notice">{message || notice}</InlineAlert>}
    {waiting && !providers && <Text size="sm" c="dimmed">{t("providerAuth.settings.waiting")}</Text>}
    {adding && <TextInput size="sm" leftSection={<IconSearch size={14} />} placeholder={t("providerAuth.settings.placeholder")} data-action="filter-providers" value={query} onChange={(event) => setQuery(event.currentTarget.value)} aria-label={t("providerAuth.settings.filter")} />}
    {page === "new" || selected?.custom ? <ProviderSourceForm api={api} onManage={() => setManaging(true)} provider={selected} sourceApis={sourceApis}
      onSaved={(warning, request) => { setPage("list"); setMessage(warning); setLogin(request ?? null); void load(); }} /> : null}
    {page !== "new" &&
      <div className="provider-auth-list">
        {shown.map((entry) => page === "list" ? <UnstyledButton key={entry.id} className="provider-auth-row" w="100%" data-provider={entry.id} data-auth-state={providerAuthStatus(entry).state} data-action="edit-provider" onClick={() => { setMessage(""); setPage({ id: entry.id }); }}>
          <Group wrap="nowrap" gap="xs"><Stack flex={1} miw={0} gap={1}><Text size="sm" fw={500} truncate>{entry.name}</Text><Text size="xs" c="dimmed" truncate>{entry.id} · {providerAuthStatus(entry).text}</Text></Stack><IconChevronRight size={15} /></Group>
        </UnstyledButton> : <ProviderAuthRow key={entry.id} entry={entry} adding={adding} pending={pending === entry.id}
          onLogin={(type) => setLogin({ providerId: entry.id, providerName: entry.name, type })}
          onResume={(loginId) => setLogin({ providerId: entry.id, providerName: entry.name, loginId })}
          onLogout={() => void logout(entry.id).then((done) => { if (done) back(); })} />)}
      </div>}
    {providers && (adding || page === "list") && !shown.length && <Text size="sm" c="dimmed">{adding ? t("providerAuth.settings.noMatch") : t("providerAuth.settings.empty")}</Text>}
    {adding && <Group justify="space-between" className="provider-auth-list" p="sm"><Text size="sm" fw={500}>{t("providerAuth.settings.customRow")}</Text>
      <Button variant="default" size="compact-xs" data-action="add-custom-provider" disabled={!sourceApis.length} leftSection={<IconPlus size={14} />} onClick={() => setPage("new")}>{t("providerAuth.settings.customKey")}</Button></Group>}
    {login && <ProviderLoginDialog api={api} request={login} onClose={() => { setLogin(null); void load(); }} onFinished={(status) => { if (status === "succeeded") setPage("list"); void load(); }} />}
    </Stack></div>
    {managing && selected && <ProviderModels api={api} providerId={selected.id} onBack={() => setManaging(false)} />}
  </>;
}
