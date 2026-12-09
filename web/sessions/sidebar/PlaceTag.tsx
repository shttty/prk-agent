import { Flex, Text } from "@mantine/core";
import type { GroupKind } from "./grouping/group-kind.ts";
import { GroupIcon } from "./GroupIcon.tsx";

type PlaceTagProps = { kind: GroupKind; name: string; maw?: number };

/** A row's group (project or instance) as a small icon and name, for rows shown outside their group: attention and search results, or a session on another instance. */
export function PlaceTag({ kind, name, maw = 76 }: PlaceTagProps) {
  return <Flex component="span" align="center" gap={3} miw={0} maw={maw} flex="none" className="management-place-tag" title={name}>
    <GroupIcon kind={kind} size={12} />
    <Text component="span" inherit truncate="end">{name}</Text>
  </Flex>;
}
