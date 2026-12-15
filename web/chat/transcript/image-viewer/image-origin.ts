import { t } from "../../../i18n/assemble-i18n.ts";
import type { ImageItem } from "./image-item-types.ts";

/** Where an image came from, for the caption. */
export function imageOrigin(item: ImageItem): string {
  switch (item.kind) {
    case "markdown": case "artifact": return item.path;
    case "kernel": return `cell ${item.cell.cellId}`;
    case "tool": return t("transcript.imageOrigin.tool", { name: item.toolName, id: item.toolCallId });
    case "attachment": return t("transcript.imageOrigin.attachment", { number: item.messageNumber, label: item.label });
  }
}
