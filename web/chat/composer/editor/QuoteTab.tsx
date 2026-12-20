import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Button, Portal } from "@mantine/core";
import { $nodesOfType, type LexicalEditor, type NodeKey } from "lexical";
import { useLexicalSubscription } from "@lexical/react/useLexicalSubscription";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import { unsettledQuotes } from "../unsettled-quotes.ts";
import { TaskObjectNode } from "./TaskObjectNode.tsx";
import type { StoredReference } from "../composer-types.ts";
import { QuotePreview } from "./QuotePreview.tsx";
import { quoteNumbers } from "../quote-numbers.ts";

type QuoteTabProps = { value: StoredReference; note?: string; nodeKey: NodeKey; edit: () => void; remove: () => void };

export function QuoteTab({ value, note, nodeKey, edit, remove }: QuoteTabProps) {
  const { t } = useTranslation();
  const messages = useWorkbench((state) => state.session.localMessages);
  const offset = unsettledQuotes(messages).length;
  const position = useLexicalSubscription<number | undefined>(useCallback((editor: LexicalEditor) => {
    const current = () => editor.getEditorState().read(() => {
      const references = $nodesOfType(TaskObjectNode).sort((a, b) => a.isBefore(b) ? -1 : 1).flatMap((node) => {
        const item = node.value;
        return item && !("id" in item) ? [{ ...item, key: node.getKey() }] : [];
      });
      return quoteNumbers(references).find(({ reference }) => reference.key === nodeKey)?.number;
    });
    return { initialValueFn: current, subscribe: (update) => editor.registerMutationListener(TaskObjectNode, () => update(current()), { skipInitialization: true }) };
  }, [nodeKey]));
  if (!position) return null;
  const number = offset + position;
  const label = t("composer.quote.number", { number });
  return <>
    <Button type="button" variant="light" size="compact-xs" data-quote-number={number} onClick={edit} aria-label={label} title={value.text}>{number}</Button>
    <Portal target="#composer-quotes"><QuotePreview reference={value} number={number} note={note} edit={edit} remove={remove} /></Portal>
  </>;
}
