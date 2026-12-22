import { useContext, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { IconChevronRight, IconMail } from "@tabler/icons-react";
import { activeLanguage } from "../../../../i18n/language-preference.ts";
import { sessionTitle } from "../../../../sessions/session-title.ts";
import { useWorkbench } from "../../../../workbench/subscription/use-workbench.ts";
import type { TranscriptMessage } from "../../../conversation/conversation-types.ts";
import { shortSessionId } from "../../tool-calls/short-session-id.ts";
import { PresentationContext } from "../../presentation-context.ts";
import { presentationKey } from "../../presentation/presentation-key.ts";
import { readDisclosure } from "../../presentation/read-disclosure.ts";
import { saveDisclosure } from "../../presentation/save-disclosure.ts";
import { peerOutcome } from "./peer-outcome.ts";
import "./peer-message.css";

const clock = new Intl.DateTimeFormat(activeLanguage, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
type ArrivalBatchProps = { id: string; messages: TranscriptMessage[]; render: (id: string) => ReactNode };
export function ArrivalBatch({ id, messages, render }: ArrivalBatchProps) {
  const view = useContext(PresentationContext);
  const { t } = useTranslation();
  const first = messages[0];
  const failure = messages.findLast(item => {
    const report = item.metadata.custom.peerMessage?.report;
    return report?.kind === "failure" || report?.kind === "status" && report.event === "stopped";
  });
  const subject = failure ?? messages.at(-1);
  const peer = subject?.metadata.custom.peerMessage;
  const sender = useWorkbench(state => peer && state.sessions.get(peer.sender));
  if (!first || !subject || !peer) return null;
  const name = sender ? sessionTitle(sender) : peer.label || shortSessionId(peer.sender);
  const many = messages.some(item => item.metadata.custom.peerMessage?.sender !== peer.sender);
  const outcome = peerOutcome(t, peer.report);
  const statuses = messages.filter(item => item.metadata.custom.peerMessage?.report.kind === "status").length;
  const letters = messages.length - statuses;
  const snippet = subject.content.find(part => part.type === "text")?.text;
  const stamp = subject.metadata.custom.sdkTimestamp;
  // The letter that identified the open batch can move into its middle when history grows.
  const batchKey = (message: TranscriptMessage) => presentationKey(view?.sessionId, `batch:${message.id}`);
  const member = messages.find(message => readDisclosure(view?.openedTools, batchKey(message))) ?? first;
  const key = batchKey(member);
  const open = readDisclosure(view?.openedTools, key);
  return <details className="pi-arrival" data-arrival="batch" open={open} onToggle={event => {
    const node = event.currentTarget;
    if (node === event.target && node.open !== open) saveDisclosure(view?.actions, key, node.open);
  }}>
    <summary data-action="toggle-arrivals" data-message-id={id} data-entry-id={first.metadata.custom.entryId}
      className="pi-message" onClick={event => {
        event.preventDefault();
        view?.preserveDisclosure(event.currentTarget);
        saveDisclosure(view?.actions, key, !open);
      }}>
      <IconMail size={16} />
      <strong>{many ? t("transcript.selection.others", { name }) : name}</strong>
      {messages.length > 1 && letters > 0 && <span>{t("transcript.selection.arrival", { count: letters })}</span>}
      {messages.length > 1 && statuses > 0 && <span>{t("transcript.selection.statusCount", { count: statuses })}</span>}
      {outcome && <span className={failure ? "pi-arrival-failure" : undefined}>{outcome}</span>}
      <span className="pi-arrival-preview">{snippet?.trimStart().slice(0, 140).split("\n", 1)[0]}</span>
      {stamp && <time>{clock.format(stamp)}</time>}
      <IconChevronRight size={14} />
    </summary>
    {messages.map(message => <div key={message.id} data-arrival="letter">{render(message.id)}</div>)}
  </details>;
}
