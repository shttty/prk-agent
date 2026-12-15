import { t } from "../../i18n/assemble-i18n.ts";
import type { SessionGroup, UnreadableItem } from "../sidebar/sidebar-types.ts";

/** The sidebar group of unreadable sessions whose active/archived location is unknown (e.g. their archive metadata is itself invalid); never an instance, project or archive. */
export const unknownLocationGroup = (items: UnreadableItem[]): SessionGroup => ({ id: "unreadable-unknown", name: t("unreadable.unknownLocationGroup.name"), target: null, sessions: items });
