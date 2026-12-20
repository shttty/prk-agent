import { UnstyledButton } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useWorkbench } from "../../../../workbench/subscription/use-workbench.ts";
import { quoteNumbers } from "../../../composer/quote-numbers.ts";
import type { TranscriptMessage } from "../../../conversation/conversation-types.ts";
import "./quotes.css";

/** Only draft references mark their source. A merged reply may contain several SDK entries. */
export function SourceNumbers({ message }: { message: TranscriptMessage }) {
  const { t } = useTranslation();
  const references = useWorkbench(state => state.references);
  const custom = message.metadata.custom;
  if (!custom.entrySessionId || !references.length || custom.peerMessage?.batch) return null;
  return quoteNumbers(references).map(({ number, reference }) => {
    const { sessionId, entryId, text } = reference;
    if (sessionId !== custom.entrySessionId || !entryId) return null;
    if (entryId !== custom.entryId && !message.content.some(part => part.type === "text" && part.entryId === entryId)) return null;
    return <UnstyledButton key={number} className="pi-source-number" data-quote-number={number} data-action="source-number"
      title={text} aria-label={t("transcript.selection.number", { number })} onClick={() => {
        document.querySelector<HTMLButtonElement>(`[data-action="edit-reference"][data-quote-number="${number}"]`)?.click();
      }} />;
  });
}
