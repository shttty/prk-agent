import { ThreadPrimitive, useAuiState } from "@assistant-ui/react";
import { projectedMessage } from "../conversation/messages/projected-message.ts";
import type { TranscriptMessage } from "../conversation/conversation-types.ts";
import { MessageView } from "./MessageView.tsx";
import { ArrivalBatch } from "./messages/peer/ArrivalBatch.tsx";

function ScopedMessage() {
  const message = useAuiState(state => state.message);
  return <MessageView message={projectedMessage(message)} />;
}
const COMPONENTS = { Message: ScopedMessage };
const render = (id: string) => <ThreadPrimitive.Unstable_MessageById messageId={id} components={COMPONENTS} />;

export function TranscriptRow({ id, messages }: { id: string; messages?: TranscriptMessage[] }) {
  return messages ? <ArrivalBatch id={id} messages={messages} render={render} /> : render(id);
}
