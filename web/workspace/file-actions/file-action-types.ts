import type { ParseKeys } from "i18next";
import type { Icon } from "@tabler/icons-react";

type ActionLabel = Extract<ParseKeys, `files.action.${string}`>;

export type FileActionId = "open" | "newFile" | "newFolder" | "upload" | "paste" | "rename" | "duplicate" | "copy" | "cut" | "copyPath" | "download" | "toggleHidden" | "refresh" | "delete";

/** How one action shows in the menu (and the phone sheet); `active*` replace them while the toggle is on. */
export type FileActionView = { label: ActionLabel; short?: ActionLabel; icon: Icon; danger?: boolean; activeLabel?: ActionLabel; activeShort?: ActionLabel; activeIcon?: Icon };
