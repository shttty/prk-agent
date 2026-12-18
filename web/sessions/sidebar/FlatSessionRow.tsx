import { UnreadDot } from "./UnreadDot.tsx";
import { sessionTitle } from "../session-title.ts";
import { Flex, Highlight, Text, UnstyledButton } from "@mantine/core";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import type { SessionRow, SessionRows } from "../../workbench/store/store-types.ts";
import { rowState } from "./labels/row-state.ts";
import { sessionPlace } from "./labels/session-place.ts";
import { PlaceTag } from "./PlaceTag.tsx";
import { SessionRowPreview } from "./SessionRowPreview.tsx";
import { TREE_MARKER, TREE_ROW_INSET } from "./sidebar-constants.ts";
import type { TargetMap } from "./sidebar-types.ts";

type FlatSessionRowProps = { sessionRow: SessionRow; sessions: SessionRows; targets: TargetMap; projectView: boolean; selected: boolean; query?: string; onSelected: (sessionId: string) => void };

/** A session shown outside the tree (a search hit): dot, title (the match marked) and the group it sits in; a click opens it. */
export function FlatSessionRow({ sessionRow, sessions, targets, projectView, selected, query = "", onSelected }: FlatSessionRowProps) {
  const state = rowState(sessionRow);
  const place = sessionPlace(sessionRow, targets, projectView);
  const label = sessionTitle(sessionRow);
  return <SessionRowPreview sessionRow={sessionRow} state={state} sessions={sessions} targets={targets}>
    <Flex component={UnstyledButton} align="center" w="100%" pl={TREE_ROW_INSET} pr={8} mih="var(--tree-row-height)" className={`management-session-row management-flat-row${selected ? " is-selected" : ""}`}
      data-action="select-session" data-session-id={sessionRow.sessionId}
      aria-current={selected ? "true" : undefined} onClick={() => onSelected(sessionRow.sessionId)}>
      <Flex w={TREE_MARKER} justify="center" flex="none" mr="var(--tree-label-gap)" data-state={state.key} role="img" aria-label={state.label}><StatusDot tone={state.tone} size={7} /></Flex>
      {query ? <Highlight component="span" highlight={query.trim()} truncate="end" miw={0} className="management-session-title">{label}</Highlight>
        : <Text component="span" truncate="end" miw={0} className="management-session-title">{label}</Text>}
      {sessionRow.done && <UnreadDot />}
      <Flex component="span" ml="auto" pl={8} flex="none"><PlaceTag kind={place.kind} name={place.name} /></Flex>
    </Flex>
  </SessionRowPreview>;
}
