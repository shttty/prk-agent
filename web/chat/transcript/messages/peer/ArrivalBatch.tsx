import { useContext, type ReactNode, type SyntheticEvent } from "react";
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
import "./peer-message.css";

const clock = new Intl.DateTimeFormat(activeLanguage, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
type ArrivalBatchProps = { id: string; messages: TranscriptMessage[]; render: (id: string) => ReactNode };
export function ArrivalBatch({ id, messages, render }: ArrivalBatchProps) {
  const view = useContext(PresentationContext);
  const first = messages[0];
  if (!first) return null;
  const disclosure = (key: string) => {
    const open = readDisclosure(view?.openedTools, key);
    return { open, onToggle(event: SyntheticEvent<HTMLDetailsElement>) {
      const node = event.currentTarget;
      if (node === event.target && node.open !== open) saveDisclosure(view?.actions, key, node.open);
    } };
  };
  // The letter that identified the open batch can move into its middle when history grows.
  const batchKey = (message: TranscriptMessage) => presentationKey(view?.sessionId, `batch:${message.id}`);
  const member = messages.find(message => readDisclosure(view?.openedTools, batchKey(message))) ?? first;
  return <details className="pi-arrival" data-arrival="batch" {...disclosure(batchKey(member))}>
    <Subject messages={messages} message={first} id={id} />
    {messages.map(message => <details key={message.id} data-arrival="letter" {...disclosure(presentationKey(view?.sessionId, `letter:${message.id}`))}>
      <Subject message={message} />
      {render(message.id)}
    </details>)}
  </details>;
}

function Subject({ message, messages, id }: { message: TranscriptMessage; messages?: TranscriptMessage[]; id?: string }) {
  const { t } = useTranslation();
  const view = useContext(PresentationContext);
  const peer = message.metadata.custom.peerMessage;
  const sender = useWorkbench(state => peer && state.sessions.get(peer.sender));
  if (!peer) return null;
  const name = sender ? sessionTitle(sender) : peer.label || shortSessionId(peer.sender);
  const many = messages?.some(item => item.metadata.custom.peerMessage?.sender !== peer.sender);
  const snippet = message.content.find(part => part.type === "text")?.text;
  const stamp = (messages?.at(-1) ?? message).metadata.custom.sdkTimestamp;
  return <summary data-action={messages ? "toggle-arrivals" : "toggle-letter"} data-message-id={id}
    data-entry-id={messages ? message.metadata.custom.entryId : undefined}
    className={messages ? "pi-message" : undefined} onClick={event => {
      event.preventDefault();
      const parent = event.currentTarget.parentElement;
      view?.preserveDisclosure(event.currentTarget);
      if (!(parent instanceof HTMLDetailsElement)) return;
      parent.open = !parent.open;
      if (messages && parent.open && !parent.querySelector(":scope > details[open]")) {
        const first = parent.querySelector(":scope > details");
        if (first instanceof HTMLDetailsElement) first.open = true;
      }
    }}>
    {messages && <IconMail size={16} />}
    <strong>{many ? t("transcript.selection.others", { name }) : name}</strong>
    {messages && <span>{t("transcript.selection.arrival", { count: messages.length })}</span>}
    <span className="pi-arrival-preview">{snippet?.slice(0, 140)}</span>
    {stamp && <time>{clock.format(stamp)}</time>}
    <IconChevronRight size={14} />
  </summary>;
}
