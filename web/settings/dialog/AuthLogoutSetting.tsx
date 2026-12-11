import { useState } from "react";
import { Button } from "@mantine/core";
import { IconLogout } from "@tabler/icons-react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import type { PageApi } from "../../shell/page/page-types.ts";

type AuthLogoutSettingProps = { enabled: boolean; api: PageApi };

export function AuthLogoutSetting({ enabled, api }: AuthLogoutSettingProps) {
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
      setError(cause instanceof Error ? cause.message : "退出登录失败。");
      setBusy(false);
    }
  };
  return <section className="settings-section" data-section="auth">
    <h3 className="pi-settings-heading">访问验证</h3>
    <div className="pi-settings-group"><div className="pi-settings-row is-static">
      <span className="pi-settings-icon" aria-hidden="true"><IconLogout size={16} stroke={1.7} /></span>
      <span className="pi-settings-title">退出当前浏览器登录</span>
      <Button id="auth-logout" size="xs" variant="default" loading={busy} onClick={() => void logout()}>退出登录</Button>
    </div></div>
    {error ? <InlineAlert role="alert" size="xs">{error}</InlineAlert> : null}
  </section>;
}
