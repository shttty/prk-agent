import { useTranslation } from "react-i18next";
import type { ProviderAuthEntry, ProviderAuthType } from "../../../src/gateway/wire/web-types.ts";
import { useState } from "react";
import { Button, Group, Stack, Text } from "@mantine/core";
import { providerAuthStatus } from "./provider-auth-status.ts";

type ProviderAuthRowProps = {
  entry: ProviderAuthEntry; adding: boolean; pending: boolean;
  onLogin: (type: ProviderAuthType) => void; onResume: (loginId: string) => void; onLogout: () => void;
};

/** One provider: name, ID and where its credential comes from, then the logins it offers. Logout asks once inline. */
export function ProviderAuthRow({ entry, adding, pending, onLogin, onResume, onLogout }: ProviderAuthRowProps) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const status = providerAuthStatus(entry);
  const { oauth, apiKey } = entry.methods;
  return <div className="provider-auth-row" data-provider={entry.id} data-auth-state={status.state} data-login-active={entry.activeLoginId ? "true" : undefined}>
    <Group justify="space-between" align="flex-start" gap="xs">
      <Stack gap={0} miw={0} flex="1 1 120px">
        <Text size="sm" fw={500} truncate>{entry.name}</Text>
        <Text size="xs" c="dimmed" ff="monospace" truncate>{entry.id}</Text>
        {!adding && <Text size="xs" c="dimmed" data-auth-status>{status.text}</Text>}
      </Stack>
      <Group gap={6} justify="flex-end" wrap="nowrap">
        {entry.activeLoginId ? <Button size="compact-xs" variant="light" color="gray" data-action="resume-login" onClick={() => onResume(entry.activeLoginId ?? "")}>{t("providerAuth.row.resume")}</Button> : null}
        {!entry.activeLoginId && oauth && (adding || (entry.activeType ?? entry.storedType) === "oauth") ? <Button size="compact-xs" variant="default" data-action="login-oauth" disabled={pending} onClick={() => onLogin("oauth")}>{t("providerAuth.row.account")}</Button> : null}
        {!entry.activeLoginId && apiKey && !entry.custom && (adding || (entry.activeType ?? entry.storedType) !== "oauth") ? <Button size="compact-xs" variant="default" data-action="login-api-key" disabled={pending} onClick={() => onLogin("api_key")}>{t("providerAuth.row.apiKey")}</Button> : null}
        {!adding && !entry.activeLoginId && entry.canLogout && !confirming ? <Button size="compact-xs" variant="subtle" color="gray" data-action="logout" disabled={pending} onClick={() => setConfirming(true)}>{t("providerAuth.row.logout")}</Button> : null}
      </Group>
    </Group>
    {confirming ? <Group className="provider-auth-confirm" gap="xs" justify="space-between" mt={8} data-confirm="logout">
      <Text size="xs" c="dimmed" flex="1 1 220px">{t("providerAuth.row.confirmHint")}</Text>
      <Group gap={6}>
        <Button size="compact-xs" variant="default" data-action="cancel-logout" onClick={() => setConfirming(false)}>{t("providerAuth.row.cancel")}</Button>
        <Button size="compact-xs" color="red" data-action="confirm-logout" loading={pending} onClick={() => { setConfirming(false); onLogout(); }}>{t("providerAuth.row.confirm")}</Button>
      </Group>
    </Group> : null}
  </div>;
}
