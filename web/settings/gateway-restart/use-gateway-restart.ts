import { t } from "../../i18n/assemble-i18n.ts";
import type { PageApi } from "../../shell/page/page-types.ts";
import { toFailure } from "../../shell/page/to-failure.ts";
import { useState } from "react";

type RestartPhase = { status: "idle" | "running" | "done" } | { status: "failed"; message: string };
export const ERROR_TEXT = {
  NOT_CONFIGURED: "gatewayRestart.failure.unconfigured",
  SYSTEMCTL_TIMEOUT: "gatewayRestart.failure.timeout",
} as const;

/** The one Gateway restart flow (`POST /api/gateway/restart`, run by the API process through systemd): confirm, then
 * idle → running → done | failed. Every restart entry (通用 settings, plugin notice) uses this; nothing reconnects here. */
export function useGatewayRestart(api: PageApi) {
  const [confirming, setConfirming] = useState(false);
  const [phase, setPhase] = useState<RestartPhase>({ status: "idle" });
  const restart = async () => {
    setConfirming(false);
    setPhase({ status: "running" });
    try {
      await api.post("/gateway/restart", {});
      setPhase({ status: "done" });
    } catch (cause) {
      const error = toFailure(cause);
      const key = ERROR_TEXT[error.code as keyof typeof ERROR_TEXT];
      setPhase({ status: "failed", message: key ? t(key) : error.message || t("gatewayRestart.failure.failed") });
    }
  };
  return { confirming, setConfirming, phase, restart };
}
