import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button, Group, NativeSelect, PasswordInput, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import type { PageApi } from "../../shell/page/page-types.ts";
import type { ProviderAuthEntry, ProviderLoginSnapshot, ProviderSourceInput, ProviderSourceResult } from "../../../src/gateway/wire/web-types.ts";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { RequestError } from "../../workbench/store/requests/request-error.ts";
import { PROVIDER_AUTH_PATH } from "./provider-auth-constants.ts";
import type { LoginRequest } from "./use-provider-login.ts";

type ProviderSourceFormProps = {
  api: PageApi;
  onManage: () => void;
  provider?: ProviderAuthEntry;
  sourceApis: readonly string[];
  onSaved: (warning: string, request?: LoginRequest) => void;
};

export function ProviderSourceForm({ api, provider, sourceApis, onSaved, onManage }: ProviderSourceFormProps) {
  const { t } = useTranslation();
  const custom = provider?.custom;
  const [proxy, setProxy] = useState<string>(custom?.proxy ?? "default");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const protocols = [...sourceApis];
  if (custom && !sourceApis.includes(custom.api ?? "")) protocols.unshift(custom.api ?? "");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const field = (name: string) => String(fields.get(name) ?? "").trim();
    const providerId = provider?.id ?? field("providerId");
    const name = field("name") || providerId;
    const key = String(fields.get("key") ?? "");
    const input: ProviderSourceInput = {
      create: !provider, providerId, name,
      ...(field("api") && field("api") !== custom?.api ? { api: field("api") } : {}),
      ...(field("baseUrl") && field("baseUrl") !== custom?.baseUrl ? { baseUrl: field("baseUrl") } : {}),
      ...(proxy === "custom" ? (field("endpoint") ? { proxy: field("endpoint") } : {}) : { proxy: proxy === "direct" ? false : null }),
    };
    setBusy(true); setError("");
    let saved = false;
    try {
      const result = await api.post<ProviderSourceResult>("/api/settings/provider-sources", input);
      saved = true;
      if (!result.refreshed) return onSaved(t("providerAuth.source.refreshFailed"));
      const notice = !provider || proxy !== custom?.proxy || field("endpoint") || (proxy !== "default" && input.api)
        ? t("providerAuth.source.restart") : "";
      if (key) {
        const base = `${PROVIDER_AUTH_PATH}/login`;
        let flow = await api.post<ProviderLoginSnapshot>(base, { providerId, type: "api_key" });
        if (flow.prompt?.type === "secret") {
          flow = await api.post<ProviderLoginSnapshot>(`${base}/${encodeURIComponent(flow.loginId)}/respond`, { promptId: flow.prompt.promptId, value: key });
        }
        if (flow.status !== "succeeded" || flow.catalogWarning) {
          return onSaved(t("providerAuth.source.checkLogin"), { providerId, providerName: name, loginId: flow.loginId });
        }
      }
      onSaved(notice);
    } catch (cause) {
      if (saved) return onSaved(t("providerAuth.source.partial"));
      setError(cause instanceof RequestError && cause.details?.providerId === providerId ? t("providerAuth.source.taken") : t("providerAuth.source.failed"));
    } finally { setBusy(false); }
  };
  return <form id="provider-source-form" autoComplete="off" onSubmit={(event) => void submit(event)}>
    <Stack gap="sm">
      {provider && custom?.api && <Button type="button" variant="default" data-action="manage-models" disabled={busy || !!provider.activeLoginId} onClick={onManage}>
        {t("providerModels.models.title")}
      </Button>}
      {error && <InlineAlert>{error}</InlineAlert>}
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
        <TextInput name="name" label={t("providerAuth.source.name")} defaultValue={provider?.name} />
        <TextInput name="providerId" label={t("providerAuth.source.id")} required defaultValue={provider?.id} readOnly={!!provider} spellCheck={false} />
      </SimpleGrid>
      <NativeSelect name="api" label={t("providerAuth.source.api")} defaultValue={custom ? custom.api ?? "" : "openai-responses"}
        data={protocols.map((value) => ({ value, label: value || t("providerAuth.source.perModel") }))} />
      <TextInput name="baseUrl" type="url" spellCheck={false} label={t("providerAuth.source.url")} defaultValue={custom?.baseUrl} required={!custom || !!custom.baseUrl}
        placeholder={custom && !custom.baseUrl ? t("providerAuth.source.keepUrl") : undefined} />
      {custom?.keyProtected ? <Text size="sm" c="dimmed">{t("providerAuth.source.protected")}</Text>
        : <PasswordInput name="key" label={t("providerAuth.source.key")} autoComplete="off" spellCheck={false} required={!provider} pattern=".*\S.*"
          placeholder={provider ? t("providerAuth.source.keepKey") : undefined} />}
      <NativeSelect name="proxy" label={t("providerAuth.source.proxy")} value={proxy} onChange={(event) => setProxy(event.currentTarget.value)} data={[
        { value: "default", label: t("providerAuth.source.inherit") }, { value: "direct", label: t("providerAuth.source.direct") }, { value: "custom", label: t("providerAuth.source.other") },
      ]} />
      {proxy === "custom" && <PasswordInput name="endpoint" autoComplete="off" spellCheck={false} label={t("providerAuth.source.endpoint")} required={custom?.proxy !== "custom"}
        placeholder={custom?.proxy === "custom" ? t("providerAuth.source.keepProxy") : undefined} />}
      <Text size="xs" c="dimmed">{t("providerAuth.source.proxyHint")}</Text>
      <Group justify="flex-end"><Button size="sm" type="submit" data-action="save-provider-source" loading={busy} disabled={!!provider?.activeLoginId}>{t("providerAuth.source.save")}</Button></Group>
    </Stack>
  </form>;
}
