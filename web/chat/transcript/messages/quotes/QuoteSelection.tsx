import { useTranslation } from "react-i18next";
import { SelectionToolbarPrimitive } from "@assistant-ui/react";
import { Button } from "@mantine/core";
import { IconQuote } from "@tabler/icons-react";
import type { ChatActions } from "../../../thread/chat-actions-types.ts";
import { useWorkbenchStore } from "../../../../workbench/subscription/use-workbench-store.ts";
import { attachQuote } from "./attach-quote.ts";

export function QuoteSelection({ actions }: { actions: ChatActions }) {
  const { t } = useTranslation();
  const store = useWorkbenchStore();
  const quote = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;
    const start = selection.getRangeAt(0).startContainer;
    const anchor = start instanceof Element ? start : start.parentElement;
    const part = anchor?.closest<HTMLElement>("[data-quote-role]");
    const source = part?.dataset;
    attachQuote(actions, store.getSnapshot(), selection.toString(), source?.quoteRole ?? "", source?.quoteSession, source?.quoteEntry);
  };
  return <SelectionToolbarPrimitive.Root>
    <Button size="compact-sm" data-action="quote-selection" leftSection={<IconQuote size={14} />} onClick={quote}>{t("transcript.selection.quote")}</Button>
  </SelectionToolbarPrimitive.Root>;
}
