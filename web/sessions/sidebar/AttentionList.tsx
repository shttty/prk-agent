import { Box, Flex, Text } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import type { SessionRow } from "../../workbench/store/store-types.ts";
import { FlatSessionRow } from "./FlatSessionRow.tsx";
import type { TargetMap } from "./sidebar-types.ts";

type AttentionListProps = { rows: SessionRow[]; targets: TargetMap; projectView: boolean; selectedSessionId: string | null; onSelected: (sessionId: string) => void };

/** "需要处理": every session stopped on an error or waiting for the user, folded groups included, above the list. Not rendered at all while there is none. */
export function AttentionList({ rows, targets, projectView, selectedSessionId, onSelected }: AttentionListProps) {
  if (!rows.length) return null;
  return <Box component="section" flex="none" mx={6} mb={4} pb={6} className="management-attention" aria-label="需要处理的会话" data-attention-count={rows.length}>
    <Flex align="center" gap={6} h={24} px={8} className="management-attention-heading">
      <IconAlertTriangle size={13} stroke={2} aria-hidden="true" />
      <Text component="span" inherit>需要处理</Text>
      <Text component="span" inherit className="management-attention-count">{rows.length}</Text>
    </Flex>
    {rows.map((row) => <FlatSessionRow key={row.sessionId} attention sessionRow={row} targets={targets} projectView={projectView} selected={row.sessionId === selectedSessionId} onSelected={onSelected} />)}
  </Box>;
}
