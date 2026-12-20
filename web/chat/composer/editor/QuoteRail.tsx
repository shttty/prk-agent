import { Group } from "@mantine/core";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import type { ChatActions } from "../../thread/chat-actions-types.ts";
import { unsettledQuotes } from "../unsettled-quotes.ts";
import { QuotePreview } from "./QuotePreview.tsx";

export function QuoteRail({ actions }: { actions: ChatActions }) {
  const messages = useWorkbench((state) => state.session.localMessages);
  return <Group id="composer-quotes" wrap="nowrap" gap={4}>
    {unsettledQuotes(messages).map(({ reference, requestId, number, status, note }) => <QuotePreview
      key={`${requestId}:${number}`} reference={reference} number={number} note={note}
      edit={status !== "sending" ? () => actions.editLocalMessage(requestId) : undefined} />)}
  </Group>;
}
