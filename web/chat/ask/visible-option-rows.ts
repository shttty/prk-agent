import { reservedKey } from "../../../shared/ask-reserved-key.ts";
import { t } from "../../i18n/assemble-i18n.ts";
import type { AskQuestion } from "./ask-types.ts";

/** Keep wire indices for selections, notes and keyboard navigation. */
export function visibleOptionRows(question: AskQuestion) {
  const other = reservedKey(t("ask.panel.other"));
  const chat = reservedKey(t("ask.dialog.chat"));
  const rows = new Set<number>();
  question.options.forEach(({ label }, row) => {
    const key = reservedKey(label);
    if (key !== other && key !== chat) rows.add(row);
  });
  return rows;
}
