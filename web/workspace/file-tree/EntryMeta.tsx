import { useTranslation } from "react-i18next";
import type { DirEntry } from "../file-paths/path-types.ts";
import { Group } from "@mantine/core";
import { Stack } from "@mantine/core";
import { Tooltip } from "@mantine/core";
import { shortDate } from "./short-date.ts";
import { fullDate } from "./full-date.ts";

/** A row's second line: permissions, owner (`owner:group` when they differ) and `created → modified`, one date when both
 * fall on the same day. The exact times are in its tooltip. Parts the listing lacks are left out. */
export function EntryMeta({ entry, modified }: { entry: DirEntry; modified: number }) {
  const { t } = useTranslation();
  const { permissions, owner, group, created } = entry;
  const now = new Date();
  const sameDay = created !== undefined && fullDate(created).slice(0, 10) === fullDate(modified).slice(0, 10);
  const times: [string, number][] = created === undefined ? [[t("fileTree.meta.modifiedOnly"), modified]] : [[t("fileTree.meta.created"), created], [t("fileTree.meta.modified"), modified]];
  const label = <Group gap=".6rem" wrap="nowrap" align="flex-start">
    <Stack gap={0} className="pi-files-tip-labels">{times.map(([name]) => <span key={name}>{name}</span>)}</Stack>
    <Stack gap={0}>{times.map(([name, ms]) => <span key={name}>{fullDate(ms)}</span>)}</Stack>
  </Group>;
  return <Tooltip label={label} position="bottom-start" offset={6} openDelay={300} classNames={{ tooltip: "pi-files-tip" }}>
    <span className="pi-files-meta">
      {permissions === undefined ? null : <span className="pi-files-perm">{permissions}</span>}
      {owner === undefined ? null : <span>{group === undefined || group === owner ? owner : `${owner}:${group}`}</span>}
      <span className="pi-files-dates">{created === undefined || sameDay ? null : <>{shortDate(created, now)}<span className="pi-files-arrow">→</span></>}{shortDate(modified, now)}</span>
    </span>
  </Tooltip>;
}
