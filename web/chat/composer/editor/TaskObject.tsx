import { useTranslation } from "react-i18next";
import { useRef, useState } from "react";
import { useReferenceLabel } from "../../references/use-reference-label.ts";
import { ActionIcon, Button, Group, Stack, Textarea, UnstyledButton } from "@mantine/core";
import { Modal } from "../../../design-system/overlay/Modal.tsx";
import { IconFile, IconMessages, IconX } from "@tabler/icons-react";
import { $createTextNode, $getNodeByKey, HISTORY_PUSH_TAG, type NodeKey } from "lexical";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { quoteSource, type QuoteReference } from "../../references/quote-source.ts";
import { TaskObjectNode } from "./TaskObjectNode.tsx";
import type { StoredAttachment } from "../composer-types.ts";
import { AttachmentChips } from "../attachments/AttachmentChips.tsx";
import { QuoteTab } from "./QuoteTab.tsx";
import { AttachmentBreak } from "./AttachmentBreak.tsx";

type TaskObjectProps = { value: StoredAttachment | QuoteReference; nodeKey: NodeKey };

export function TaskObject({ value, nodeKey }: TaskObjectProps) {
  const { t } = useTranslation();
  const [editor] = useLexicalComposerContext();
  const [editing, setEditing] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const comment = useRef<HTMLTextAreaElement>(null);
  const label = useReferenceLabel("id" in value ? undefined : value);
  const change = (action: (node: TaskObjectNode) => void) => {
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if (node instanceof TaskObjectNode) action(node);
    }, { tag: HISTORY_PUSH_TAG });
  };
  const remove = () => change((node) => node.remove());
  if ("id" in value) return <>
    <AttachmentChips attachments={[value]} onRemove={remove} />
    <AttachmentBreak nodeKey={nodeKey} />
  </>;
  const quote = value.text !== undefined;
  const { note } = value;
  const session = value.type === "session";
  const Icon = session ? IconMessages : IconFile;
  const edit = () => {
    if (quote) setEditing(true);
    else change((node) => node.replace($createTextNode(session ? "@@" : "@")).selectEnd());
  };
  return <span className="pi-reference-list" contentEditable={false}>
    {quote ? <QuoteTab value={value} nodeKey={nodeKey} edit={edit} remove={remove} /> : <span className="pi-task-object" data-kind={value.type} title={[label, value.target, value.sessionId].filter(Boolean).join(t("composer.quote.separator"))}>
      <UnstyledButton className="pi-task-value" type="button" data-action="edit-reference" onClick={edit} aria-label={t("composer.quote.edit", { label })}>
        <Group component="span" wrap="nowrap" gap={4}><Icon size={14} /><span>{label}</span></Group>
      </UnstyledButton>
      <ActionIcon type="button" variant="subtle" size="sm" color="gray" data-action="remove-reference" onClick={remove} aria-label={t("composer.quote.remove", { label })}><IconX size={14} /></ActionIcon>
    </span>}
    {!quote && <AttachmentBreak nodeKey={nodeKey} />}
    {editing && <Modal opened title={t("composer.quote.title", { label })} onClose={() => setEditing(false)} centered returnFocus={false}>
      <Stack gap="sm" onKeyDown={(event) => event.stopPropagation()}>
        <Textarea ref={input} data-autofocus id="quote-content" aria-label={t("composer.quote.content")} defaultValue={value.text} autosize minRows={3} maxRows={12} />
        {(value[quoteSource] || note !== undefined) && <Textarea ref={comment} label={t("composer.quote.comment")} defaultValue={note} autosize maxRows={6} />}
        <Group justify="flex-end">
          <Button type="button" variant="subtle" onClick={() => setEditing(false)}>{t("composer.quote.cancel")}</Button>
          <Button type="button" data-action="save-quote" onClick={() => {
            if (!input.current) return;
            const text = input.current.value;
            if (!text.trim()) remove();
            else change((node) => {
              const next = comment.current?.value;
              node.replace(TaskObjectNode.create({ ...value, text, note: next?.trim() ? next : undefined }));
            });
            setEditing(false);
          }}>{t("composer.quote.done")}</Button>
        </Group>
      </Stack>
    </Modal>}
  </span>;
}
