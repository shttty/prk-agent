import { t } from "../../../i18n/assemble-i18n.ts";
import { stripAnsi } from "../../ansi/strip-ansi.ts";
import { isPayload, type Payload } from "../../payload/is-payload.ts";

export function toolFailureReason(result: Payload | null | undefined) {
  const details = isPayload(result?.details) ? result.details : undefined;
  if (details?.cause && details.outcome === "aborted") return t("toolCalls.delivery.restarted");
  return stripAnsi([details?.reason, result?.errorMessage, result?.error].find(value => typeof value === "string" && value.trim()));
}
