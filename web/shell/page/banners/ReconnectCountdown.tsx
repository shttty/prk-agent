import type { WorkbenchState } from "../page-types.ts";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.js";
import { useTicker } from "../../../chat/transcript/tool-calls/use-ticker.ts";
import { useTranslation } from "react-i18next";

type ReconnectCountdownProps = { label: string };

/** Seconds until the shared backoff reopens the streams; nothing scheduled (an attempt in flight, or a refused
 * stream) leaves just the label. A leaf, so only this text rerenders every second. */
export default function ReconnectCountdown({ label }: ReconnectCountdownProps) {
  const { t } = useTranslation();
  const at = useWorkbench((state: WorkbenchState) => state.reconnectAt);
  const now = useTicker(at !== null);
  if (at === null) return <>{label}</>;
  const seconds = Math.ceil((at - now) / 1000);
  return <>{seconds > 0 ? t("connection.reconnect.retryIn", { label, count: seconds }) : t("connection.reconnect.inProgress", { label })}</>;
}
