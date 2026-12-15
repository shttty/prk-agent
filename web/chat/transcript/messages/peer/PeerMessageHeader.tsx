import { sessionTitle } from "../../../../sessions/session-title.ts";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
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
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const { report } = peer;
  const outcome = report.kind === "result" ? t("transcript.sender.delivered") : report.kind === "status" ? report.outcome
    : report.kind === "failure" ? failureLabel(t, report.status) : "";
  const context = useContext(PresentationContext);
  const known = useWorkbench((state) => state.sessions.get(peer.sender));
  const name = known ? sessionTitle(known) : peer.label || shortSessionId(peer.sender);
  const kind = known || peer.label ? t("transcript.sender.session") : t("transcript.sender.agent");
  const open = known && context ? () => { void context.actions.selectSession(peer.sender); } : null;
  return <>
    <Group className="pi-peer-header" pr={32} gap={6} wrap="nowrap" data-peer-report={report.kind === "status" ? "status" : undefined}
      data-peer-event={report.kind === "status" ? report.event : undefined}>
      <IconMessageForward className="pi-peer-icon" size={14} aria-hidden="true" />
      {outcome ? null : <span className="pi-peer-prefix">{kind}</span>}
      {open
        ? <UnstyledButton className="pi-peer-sender" onClick={open} title={t("transcript.sender.open", { name })}>{name}</UnstyledButton>
        : <span className="pi-peer-sender">{name}</span>}
      {outcome ? <span className="pi-peer-outcome">{t("transcript.sender.outcome", { outcome })}</span> : null}
      {raw ? <UnstyledButton className="pi-peer-source" ml="auto" px={4} fz="xs" aria-expanded={expanded}
        data-action="toggle-peer-source" onClick={(event) => {
          context?.preserveDisclosure(event.currentTarget);
          setExpanded(!expanded);
        }}>{expanded ? t("transcript.sender.collapse") : t("transcript.sender.expand")}</UnstyledButton> : null}
    </Group>
    {expanded ? <Code block className="pi-peer-source-text">{raw}</Code> : null}
  </>;
}

function failureLabel(t: TFunction, status: string) {
  if (status === "cancelled") return t("transcript.sender.cancelled");
  if (status === "unknown") return t("transcript.sender.unknown");
  return t("transcript.sender.failed");
}
