import { Box, Flex, Text, UnstyledButton } from "@mantine/core";
import { IconChevronRight } from "@tabler/icons-react";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import { alertsOf } from "../../monitor/readings/alerts-of.ts";
import { deltaLabel } from "../../monitor/readings/delta-label.ts";
import type { SessionRow as SessionRowData } from "../../workbench/store/store-types.ts";
import { CLOSED_STATES } from "./grouping/closed-last.ts";
import { highestUnder } from "./grouping/highest-under.ts";
import { statusPriority } from "./grouping/status-priority.ts";
import { treeGuide } from "./grouping/tree-guide.ts";
import { visibleOwner } from "./grouping/visible-owner.ts";
import { derivationSummary } from "./labels/derivation-summary.ts";
import { rowState } from "./labels/row-state.ts";
import { sessionLabelById } from "./labels/session-label-by-id.ts";
import { SessionMenu } from "./SessionMenu.tsx";
import { SessionRowMarks } from "./SessionRowMarks.tsx";
import { sessionEntryLabels } from "../entries/session-entry-labels.ts";
import { sessionDragHandlers } from "./session-drag-handlers.ts";
import { MAX_TREE_DEPTH, TREE_CARET, TREE_ELBOW, TREE_MARKER, TREE_ROW_INSET } from "./sidebar-constants.ts";
import type { RowContext, SessionAction, SessionDrag, TargetMap, TreeState } from "./sidebar-types.ts";
import "./session-row.css";

type SessionRowProps = {
  sessionRow: SessionRowData;
  targets: TargetMap;
  /** The sidebar's row inputs (sessions, selectedSessionId, entries and in-flight action flags). */
  rows: RowContext;
  onSelected: (sessionId: string) => void;
  onSessionAction: SessionAction;
  projectView: boolean;
  tree: TreeState;
  /** Left edge of the row in the list (px): a child starts an elbow's width right of its parent's guide. */
  x?: number;
  depth?: number;
  drag?: SessionDrag | null;
};

/** One session on one line: caret (top-level rows and parents), status dot, title, the marks worth showing, and the "…"
 * menu over the row's end while it is hovered, focused or current. Children hang below on elbow guides. */
export function SessionRow({ sessionRow, targets, rows, onSelected, onSessionAction, projectView, tree, x = 0, depth = 0, drag = null }: SessionRowProps) {
  const { sessions } = rows;
  const selected = sessionRow.sessionId === rows.selectedSessionId;
  const sessionLabel = sessionRow.label.trim() || sessionRow.sessionId;
  const cwd = sessionRow.cwd.trim();
  const entryLabels = sessionEntryLabels(rows.entries, sessionRow.sessionId);
  const temporary = sessionRow.derivation?.lifecycle === "temporary";
  const shownState = rowState(sessionRow);
  // A child managed from another instance or project hangs from an implied parent, the manager named in the tooltip.
  const remoteOwner = depth === 0 ? visibleOwner(sessionRow, sessions) : "";
  const remoteOwnerLabel = remoteOwner ? sessionLabelById(sessions, remoteOwner) : "";
  const rootGuide = treeGuide(0, true);
  const left = remoteOwnerLabel ? rootGuide + TREE_ELBOW : x;
  const children = depth < MAX_TREE_DEPTH ? tree.childrenOf.get(sessionRow.sessionId) || [] : [];
  const caret = (depth === 0 && !remoteOwnerLabel) || children.length > 0;
  const guide = treeGuide(left, caret);
  const expanded = children.length > 0 && !tree.collapsed.has(sessionRow.sessionId);
  const descendantState = !expanded && highestUnder(children, tree.childrenOf);
  const stateBelow = descendantState && statusPriority(descendantState.key) > statusPriority(shownState.key) ? descendantState : null;
  const pendingOwner = sessionRow.derivation?.pendingOwner ?? "";
  const dragging = drag?.draggedSessionId === sessionRow.sessionId;
  const { onDragStart, onDragEnd } = sessionDragHandlers(sessionRow, drag, projectView && !sessionRow.main && !rows.projectMutating);
  const title = [sessionLabel, entryLabels && `入口：${entryLabels}`, cwd ? `工作目录：${cwd}` : "", remoteOwnerLabel ? `由 ${remoteOwnerLabel} 管理` : "", pendingOwner ? `待 ${sessionLabelById(sessions, pendingOwner)} 接收` : "", !cwd && !remoteOwnerLabel ? derivationSummary(sessionRow, sessions) : ""].filter(Boolean).join("\n");
  const node = <Box className={`management-tree-node${temporary ? " is-temporary" : ""}`}>
    <Flex
      align="center"
      ms={left}
      ps={TREE_ROW_INSET}
      mih="var(--tree-row-height)"
      draggable={onDragStart !== undefined}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      data-session-id={sessionRow.sessionId}
      data-main={sessionRow.main || undefined}
      data-status={sessionRow.state}
      data-phase={sessionRow.derivation?.phase}
      data-pending-owner={pendingOwner || undefined}
      data-alert={alertsOf(sessionRow).any ? "true" : undefined}
      data-delta={deltaLabel(sessionRow) ?? undefined}
      data-dragging={dragging ? "true" : undefined}
      aria-current={selected ? "true" : undefined}
      className={`management-session-row${selected ? " is-selected" : ""}${CLOSED_STATES.has(sessionRow.state) ? " is-closed" : ""}${temporary ? " is-temporary" : ""}${depth > 0 ? " is-child" : ""}${dragging ? " is-dragging" : ""}`}
    >
      {children.length > 0
        ? <Flex component={UnstyledButton} align="center" justify="center" className="management-tree-toggle" w={TREE_CARET} h={22} flex="none" data-action="toggle-session-children" aria-expanded={expanded} aria-label={`${expanded ? "折叠" : "展开"}${sessionLabel}的子会话`} onClick={() => tree.toggle(sessionRow.sessionId)}>
          <IconChevronRight size={12} stroke={2.2} aria-hidden="true" />
        </Flex>
        : caret && <Box w={TREE_CARET} flex="none" />}
      <UnstyledButton className="management-session-select" flex={1} miw={0} data-action="select-session" onClick={() => onSelected(sessionRow.sessionId)} aria-current={selected ? "true" : undefined} title={title}>
        <Flex align="center" miw={0}>
          <Flex w={TREE_MARKER} justify="center" flex="none" mr="var(--tree-label-gap)" data-state={shownState.key} role="img" aria-label={shownState.label}>
            <StatusDot className="management-status-dot" data-session-dot="" tone={shownState.tone} size={temporary ? 5 : 7} />
          </Flex>
          <Text component="span" truncate="end" miw={0} className="management-session-title">{sessionLabel}</Text>
          <SessionRowMarks sessionRow={sessionRow} targets={targets} projectView={projectView} entryLabels={entryLabels} stateBelow={stateBelow} />
        </Flex>
      </UnstyledButton>
      <SessionMenu sessionRow={sessionRow} rows={rows} onSessionAction={onSessionAction} />
    </Flex>
    {expanded && <Box className="management-tree-branch" role="group" aria-label={`${sessionLabel}的子会话`} __vars={{ "--tree-guide": `${guide}px`, "--tree-elbow": `${TREE_ELBOW}px` }}>
      {children.map((childRow) => <SessionRow key={childRow.sessionId} sessionRow={childRow} targets={targets} rows={rows} onSelected={onSelected} onSessionAction={onSessionAction} projectView={projectView} tree={tree} x={guide + TREE_ELBOW} depth={depth + 1} drag={drag} />)}
    </Box>}
  </Box>;
  return remoteOwnerLabel ? <Box className="management-tree-branch" __vars={{ "--tree-guide": `${rootGuide}px`, "--tree-elbow": `${TREE_ELBOW}px` }}>{node}</Box> : node;
}
