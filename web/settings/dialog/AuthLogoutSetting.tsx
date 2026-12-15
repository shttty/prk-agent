import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Button } from "@mantine/core";
import { IconLogout } from "@tabler/icons-react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import type { PageApi } from "../../shell/page/page-types.ts";

type AuthLogoutSettingProps = { enabled: boolean; api: PageApi };

export function AuthLogoutSetting({ enabled, api }: AuthLogoutSettingProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!enabled) return null;
  const logout = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/logout", {});
      globalThis.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("settings.logout.failed"));
      setBusy(false);
    }
  };
  return <section className="settings-section" data-section="auth">
    <h3 className="pi-settings-heading">{t("settings.logout.heading")}</h3>
    <div className="pi-settings-group"><div className="pi-settings-row is-static">
      <span className="pi-settings-icon" aria-hidden="true"><IconLogout size={16} stroke={1.7} /></span>
      <span className="pi-settings-title">{t("settings.logout.title")}</span>
      <Button id="auth-logout" size="xs" variant="default" loading={busy} onClick={() => void logout()}>{t("settings.logout.action")}</Button>
    </div></div>
    {error ? <InlineAlert role="alert" size="xs">{error}</InlineAlert> : null}
  </section>;
}
