import { Box, Group } from "@mantine/core";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import type { ChatActions } from "../../thread/chat-actions-types.ts";
import { unsettledQuotes } from "../unsettled-quotes.ts";
import { QuotePreview } from "./QuotePreview.tsx";

export function QuoteRail({ actions }: { actions: ChatActions }) {
  const messages = useWorkbench((state) => state.session.localMessages);
  return <Box className="pi-quote-scroll">
    <Group id="composer-quotes" wrap="nowrap" gap={8} w="max-content">
      {unsettledQuotes(messages).map(({ reference, requestId, number, status }) => <QuotePreview
        key={`${requestId}:${number}`} reference={reference} number={number}
        edit={status === "failed" || status === "unknown" ? () => actions.editLocalMessage(requestId) : undefined} />)}
    </Group>
  </Box>;
}
