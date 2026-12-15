import { t } from "../../i18n/assemble-i18n.ts";
import type { Delta } from "../../../src/gateway/wire/web-types.ts";

/** How one entry differs from the previous request: "新增", "已改 3,890→4,074", or null when it is the same. */
export function changeMark(delta: Delta | null | undefined, key: string): string | null {
  if (delta?.added.some((entry) => entry.key === key)) return t("prompt.change.added");
  const changed = delta?.changed.find((entry) => entry.key === key);
  return changed ? t("prompt.change.changed", { before: changed.before.toLocaleString(), after: changed.after.toLocaleString() }) : null;
}
