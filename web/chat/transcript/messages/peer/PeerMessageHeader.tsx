import "./peer-message.css";
import { useContext, useState } from "react";
import { Code, Group, UnstyledButton } from "@mantine/core";
import { IconMessageForward } from "@tabler/icons-react";
import type { MessageCustom } from "../../../conversation/conversation-types.ts";
import { PresentationContext } from "../../presentation-context.ts";
import { shortSessionId } from "../../tool-calls/short-session-id.ts";
import { useWorkbench } from "../../../../workbench/subscription/use-workbench.ts";
/**
 * Sender line of a Gateway-stamped agent message; the name opens the sender's session when it still exists.
 * A child's report replaces the "from" prefix with what it reports (`outcome`).
 */
type PeerMessageHeaderProps = { peer: NonNullable<MessageCustom["peerMessage"]>; raw?: string };
export function PeerMessageHeader({ peer, raw }: PeerMessageHeaderProps) {
  const [expanded, setExpanded] = useState(false);
  const { report } = peer;
  const outcome = report.kind === "result" ? "已交付结果" : report.kind === "status" ? report.outcome
    : report.kind === "failure" ? failureLabel(report.status) : "";
  const context = useContext(PresentationContext);
  const known = useWorkbench((state) => state.sessions.get(peer.sender));
  const name = known?.label || peer.label || shortSessionId(peer.sender);
  const kind = peer.label ? "会话" : "Agent";
  const open = known && context ? () => { void context.actions.selectSession(peer.sender); } : null;
  return <>
    <Group className="pi-peer-header" pr={32} gap={6} wrap="nowrap" data-peer-report={report.kind === "status" ? "status" : undefined}
      data-peer-event={report.kind === "status" ? report.event : undefined}>
      <IconMessageForward className="pi-peer-icon" size={14} aria-hidden="true" />
      {outcome ? null : <span className="pi-peer-prefix">来自{kind}</span>}
      {open
        ? <UnstyledButton className="pi-peer-sender" onClick={open} title={`打开「${name}」`}>{name}</UnstyledButton>
        : <span className="pi-peer-sender">{name}</span>}
      {outcome ? <span className="pi-peer-outcome">· {outcome}</span> : null}
      {raw ? <UnstyledButton className="pi-peer-source" ml="auto" px={4} fz="xs" aria-expanded={expanded}
        data-action="toggle-peer-source" onClick={(event) => {
          context?.preserveDisclosure(event.currentTarget);
          setExpanded(!expanded);
        }}>{expanded ? "收起原文" : "原文"}</UnstyledButton> : null}
    </Group>
    {expanded ? <Code block className="pi-peer-source-text">{raw}</Code> : null}
  </>;
}

function failureLabel(status: string) {
  if (status === "cancelled") return "已取消";
  if (status === "unknown") return "结果未知";
  return "运行失败";
}
