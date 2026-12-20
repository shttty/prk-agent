import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SelectionToolbarPrimitive } from "@assistant-ui/react";
import { Button, Group } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { IconCopy, IconMessageCircle, IconQuote } from "@tabler/icons-react";
import type { ChatActions } from "../../../thread/chat-actions-types.ts";
import { useWorkbenchStore } from "../../../../workbench/subscription/use-workbench-store.ts";
import { copyLiteral } from "../../../clipboard/copy-literal.ts";
import { attachQuote } from "./attach-quote.ts";
import { selectedText } from "./selected-text.ts";
import { captureSource } from "./capture-source.ts";
import type { QuoteSource } from "../../../references/quote-source.ts";
import { QuoteComment } from "./QuoteComment.tsx";

type Excerpt = { text: string; role: string; session?: string; entry?: string; origin?: QuoteSource };
export function QuoteSelection({ actions }: { actions: ChatActions }) {
  const { t } = useTranslation();
  const store = useWorkbenchStore();
  const [excerpt, setExcerpt] = useState<Excerpt>();
  const touch = useMediaQuery("(pointer: coarse)", false, { getInitialValueInEffect: false });
  const add = ({ text, role, session, entry, origin }: Excerpt, note?: string) => {
    attachQuote(actions, store.getSnapshot(), text, role, session, entry, note, origin);
    setExcerpt(undefined);
  };
  const choose = async (action: "quote" | "comment" | "copy") => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;
    const text = selectedText(selection);
    if (action === "copy") {
      if (!await copyLiteral(text)) actions.setNotice(t("transcript.actions.failed"), "warning");
      else actions.setNotice(t("transcript.actions.copied"));
      return;
    }
    const start = selection.getRangeAt(0).startContainer;
    const anchor = start instanceof Element ? start : start.parentElement;
    const element = anchor?.closest<HTMLElement>("[data-quote-role]");
    const origin = captureSource(selection.getRangeAt(0), element);
    const source = element?.dataset;
    const part = { text, role: source?.quoteRole ?? "", session: source?.quoteSession, entry: source?.quoteEntry, origin };
    selection.removeAllRanges();
    if (action === "comment") setExcerpt(part);
    else add(part);
  };
  const button = { variant: "subtle", size: "compact-sm", h: touch ? 44 : 32 };
  // Touch selection already has a native toolbar next to the text; dock in the composer area instead.
  return <>
    <SelectionToolbarPrimitive.Root style={touch ? {
      top: "auto", bottom: "calc(8px + env(safe-area-inset-bottom))", left: "50%", transform: "translateX(-50%)",
    } : undefined}>
      <Group wrap="nowrap" gap={2} className="pi-selection-actions" p={4}>
        <Button {...button} data-action="comment-selection" leftSection={<IconMessageCircle size={15} />} onClick={() => void choose("comment")}>{t("transcript.selection.comment")}</Button>
        <Button {...button} data-action="quote-selection" leftSection={<IconQuote size={15} />} onClick={() => void choose("quote")}>{t("transcript.selection.quote")}</Button>
        <Button {...button} data-action="copy-selection" leftSection={<IconCopy size={15} />} onClick={() => void choose("copy")}>{t("transcript.selection.copy")}</Button>
      </Group>
    </SelectionToolbarPrimitive.Root>
    {excerpt && <QuoteComment text={excerpt.text} onClose={() => setExcerpt(undefined)} onConfirm={note => add(excerpt, note)} />}
  </>;
}
