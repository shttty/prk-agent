import { t } from "../../i18n/assemble-i18n.ts";
import type { HostedExtensionUiSnapshot } from "../../../src/gateway/wire/web-types.ts";

export function notificationText({ code, details, message }: HostedExtensionUiSnapshot["notifications"][number]): string {
  if (code === "SHAKE_EMPTY") return t("extensionUi.shake.empty");
  if (code === "SHAKE_APPLIED" && typeof details?.count === "number" && typeof details.tokensSaved === "number") {
    return t("extensionUi.shake.applied", { count: details.count, tokensSaved: details.tokensSaved.toLocaleString("en-US") });
  }
  switch (details?.reason) {
    case "shake-disabled": return t("extensionUi.shake.disabled");
    case "shake-busy": return t("extensionUi.shake.busy");
    case "shake-usage": return t("extensionUi.shake.usage");
    default: return message;
  }
}
