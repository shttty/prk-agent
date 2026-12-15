import type { DirEntry } from "../file-paths/path-types.ts";
import type { FileActionId, FileActionView } from "./file-action-types.ts";
import { IconFile } from "@tabler/icons-react";
import { IconFilePlus } from "@tabler/icons-react";
import { IconFolderPlus } from "@tabler/icons-react";
import { IconUpload } from "@tabler/icons-react";
import { IconClipboard } from "@tabler/icons-react";
import { IconPencil } from "@tabler/icons-react";
import { IconCopyPlus } from "@tabler/icons-react";
import { IconCopy } from "@tabler/icons-react";
import { IconCut } from "@tabler/icons-react";
import { IconLink } from "@tabler/icons-react";
import { IconDownload } from "@tabler/icons-react";
import { IconEye } from "@tabler/icons-react";
import { IconEyeOff } from "@tabler/icons-react";
import { IconRefresh } from "@tabler/icons-react";
import { IconTrash } from "@tabler/icons-react";
export const ACTIONS: Record<FileActionId, FileActionView> = {
  open: { label: "files.action.open", icon: IconFile },
  newFile: { label: "files.action.newFile", short: "files.action.shortFile", icon: IconFilePlus },
  newFolder: { label: "files.action.newFolder", short: "files.action.shortFolder", icon: IconFolderPlus },
  upload: { label: "files.action.upload", icon: IconUpload },
  paste: { label: "files.action.paste", icon: IconClipboard },
  rename: { label: "files.action.rename", icon: IconPencil },
  duplicate: { label: "files.action.duplicate", short: "files.action.shortDuplicate", icon: IconCopyPlus },
  copy: { label: "files.action.copy", icon: IconCopy },
  cut: { label: "files.action.cut", icon: IconCut },
  copyPath: { label: "files.action.copyPath", short: "files.action.shortPath", icon: IconLink },
  download: { label: "files.action.download", icon: IconDownload },
  toggleHidden: { label: "files.action.showHidden", short: "files.action.shortShowHidden", activeLabel: "files.action.hideDots", activeShort: "files.action.shortHideDots", icon: IconEye, activeIcon: IconEyeOff },
  refresh: { label: "files.action.refresh", icon: IconRefresh },
  delete: { label: "files.action.delete", icon: IconTrash, danger: true },
} as const;

export function fileActionGroups(entry: DirEntry | null, canPaste: boolean): FileActionId[][] {
  const paste: FileActionId[] = canPaste ? ["paste"] : [];
  if (!entry) return [["newFile", "newFolder", "upload", ...paste], ["toggleHidden", "refresh"]];
  if (entry.type === "directory") return [["newFile", "newFolder", ...paste], ["rename", "duplicate", "copy", "cut", "copyPath"], ["delete"]];
  return [["open", "rename", "duplicate"], ["copy", "cut", "copyPath", "download"], ["delete"]];
}
