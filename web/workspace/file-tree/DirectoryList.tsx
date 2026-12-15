import { useTranslation } from "react-i18next";
import { useTreeContext } from "./use-tree-context.ts";
import { visibleEntries } from "../file-paths/visible-entries.ts";
import { NameInput } from "../file-actions/NameInput.tsx";
import { IconFolder } from "@tabler/icons-react";
import { IconFile } from "@tabler/icons-react";
import { Loader } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { FileRow } from "./FileRow.tsx";
export function DirectoryList({ path }: { path: string }) {
  const { t } = useTranslation();
  const { nodes, editing, commitName, cancelEdit, showHidden, query } = useTreeContext();
  const node = nodes[path];
  const entries = visibleEntries(node?.entries, { showHidden, query });
  const creating = (editing?.kind === "file" || editing?.kind === "directory") && editing.dir === path
    ? <NameInput icon={editing.kind === "directory" ? IconFolder : IconFile} label={editing.kind === "directory" ? t("fileTree.list.folderName") : t("fileTree.list.fileName")} onCommit={commitName} onCancel={cancelEdit} />
    : null;
  if (!node || (node.loading && !node.entries)) return <div className="pi-files-note"><Loader size={12} /></div>;
  if (node.error) return <InlineAlert m="xs">{node.error}</InlineAlert>;
  const cut = node.truncated ? <div className="pi-files-note" data-state="truncated">{t("fileTree.list.truncated")}</div> : null;
  if (!entries.length && !creating) return <><div className="pi-files-note" data-state={query.trim() ? "no-match" : "empty"}>{query.trim() ? t("fileTree.list.noMatch") : node.entries?.length ? t("fileTree.list.hidden") : t("fileTree.list.empty")}</div>{cut}</>;
  return <><ul>{creating ? <li>{creating}</li> : null}{entries.map((entry) => <FileRow key={entry.path} entry={entry} />)}</ul>{cut}</>;
}
