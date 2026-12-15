import { useTranslation } from "react-i18next";
import { Center, Text } from "@mantine/core";
import type { AbsoluteListing } from "../../../src/gateway/wire/web-types.ts";
import { visibleEntries } from "../../workspace/file-paths/visible-entries.js";
import { sortEntries } from "../../workspace/file-paths/sort-entries.js";
import { isDir } from "../../workspace/file-paths/is-dir.js";
import { EntryRow } from "../../workspace/file-tree/EntryRow.jsx";

const EMPTY_TEXT = { empty: "instances.entries.empty", "hidden-only": "instances.entries.hidden", "no-match": "instances.entries.noMatch" } as const;

type PickerEntriesProps = { entries: AbsoluteListing["entries"]; showHidden: boolean; query: string; fileMode: boolean; onOpen: (path: string) => void; onPick: (path: string) => void };

/** The listed directory after the hidden-file switch and the name filter. Folders open; files are picked in file mode, inert otherwise. */
export function PickerEntries({ entries, showHidden, query, fileMode, onOpen, onPick }: PickerEntriesProps) {
  const { t } = useTranslation();
  const shown: AbsoluteListing["entries"] = sortEntries(visibleEntries(entries, { showHidden, query }));
  if (!shown.length) {
    const state = !entries.length ? "empty" : query.trim() ? "no-match" : "hidden-only";
    return <Center mih={94} p="md" data-state={state}><Text size="sm" c="dimmed" ta="center">{t(EMPTY_TEXT[state])}</Text></Center>;
  }
  return <ul className="management-directory-entries" aria-label={t("instances.entries.label")}>
    {shown.map((entry) => <li key={entry.path}>
      {isDir(entry)
        ? <EntryRow entry={entry} data-action="directory-open" data-path={entry.path} aria-label={t("instances.entries.open", { name: entry.name })} onClick={() => onOpen(entry.path)} />
        : fileMode
          ? <EntryRow entry={entry} data-action="file-select" data-path={entry.path} aria-label={t("instances.entries.choose", { name: entry.name })} onClick={() => onPick(entry.path)} />
          : <EntryRow entry={entry} data-path={entry.path} disabled onClick={undefined} />}
    </li>)}
  </ul>;
}
