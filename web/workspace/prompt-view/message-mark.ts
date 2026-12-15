import { t } from "../../i18n/assemble-i18n.ts";
import type { PromptDiff } from "../../../src/gateway/wire/web-types.ts";

/** How message `index` stands against the previous request: new at the end, or the place where the shared prefix breaks. */
export function messageMark(change: PromptDiff["messages"] | undefined, index: number): string | null {
  if (!change) return null;
  if (!change.prefixStable && index === change.commonPrefix) return t("prompt.mark.broken");
  return index >= change.before ? t("prompt.mark.added") : null;
}
