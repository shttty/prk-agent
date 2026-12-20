import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { quoteSource, type QuoteReference } from "../../../references/quote-source.ts";
import type { ChatActions } from "../../../thread/chat-actions-types.ts";
import type { TurnNavigatorProps } from "../../turn-navigator/turn-navigator-types.ts";
import { sourceRange } from "./source-range.ts";

type Inputs = Pick<TurnNavigatorProps, "revealMessage" | "turnJumpRef"> & { actions: ChatActions; snapshotSessionId?: string };
export function useRevealSource({ actions, snapshotSessionId, revealMessage, turnJumpRef }: Inputs) {
  const { t } = useTranslation();
  const [source, setSource] = useState<TurnNavigatorProps["source"]>();
  const revealSource = useCallback(async (sessionId: string, entryId?: string, reference?: QuoteReference) => {
    if (sessionId !== snapshotSessionId && !await actions.selectSession(sessionId)) {
      actions.setNotice(t("chat.surface.unavailable"), "warning");
      return;
    }
    if (!entryId) return;
    const origin = reference?.[quoteSource];
    const fallback = () => actions.setNotice(t("transcript.navigation.entry"));
    if (origin && sessionId === snapshotSessionId) {
      turnJumpRef.current.cancel();
      if (revealMessage(origin.messageId, { offset: 40, prepare: row => {
        if (!origin.range) return row;
        const range = sourceRange(row, origin);
        const parent = range?.startContainer.parentElement;
        if (!range || !parent) { fallback(); return row; }
        for (let element: Element | null = parent; element && element !== row; element = element.parentElement) {
          if (element instanceof HTMLDetailsElement) element.open = true;
          if (element.matches(".pi-message-fold")) element.dispatchEvent(new Event("prk:reveal-quote"));
        }
        return range;
      } })) return;
    }
    if (reference?.text) fallback();
    setSource({ sessionId, entryId });
  }, [actions, snapshotSessionId, revealMessage, turnJumpRef, t]);
  return { source, setSource, revealSource };
}
