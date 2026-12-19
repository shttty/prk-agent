import { useTranslation } from "react-i18next";
import { SelectionToolbarPrimitive } from "@assistant-ui/react";
import { Button } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { IconQuote } from "@tabler/icons-react";
import type { ChatActions } from "../../../thread/chat-actions-types.ts";
import { useWorkbenchStore } from "../../../../workbench/subscription/use-workbench-store.ts";
import { attachQuote } from "./attach-quote.ts";

export function QuoteSelection({ actions }: { actions: ChatActions }) {
  const { t } = useTranslation();
  const store = useWorkbenchStore();
  const touch = useMediaQuery("(pointer: coarse)", false, { getInitialValueInEffect: false });
  const quote = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;
    const start = selection.getRangeAt(0).startContainer;
    const anchor = start instanceof Element ? start : start.parentElement;
    const part = anchor?.closest<HTMLElement>("[data-quote-role]");
    const source = part?.dataset;
    attachQuote(actions, store.getSnapshot(), selection.toString(), source?.quoteRole ?? "", source?.quoteSession, source?.quoteEntry);
  };
  // Touch selection already has a native toolbar next to the text; dock in the composer area instead.
  return <SelectionToolbarPrimitive.Root style={touch ? {
    top: "auto", bottom: "calc(8px + env(safe-area-inset-bottom))", left: "50%", transform: "translateX(-50%)",
  } : undefined}>
    <Button size={touch ? "md" : "compact-sm"} h={touch ? 44 : undefined} data-action="quote-selection" leftSection={<IconQuote size={14} />} onClick={quote}>{t("transcript.selection.quote")}</Button>
  </SelectionToolbarPrimitive.Root>;
}
