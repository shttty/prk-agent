import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Group, Modal, Stack, Text, Textarea } from "@mantine/core";

type QuoteCommentProps = { text: string; onClose: () => void; onConfirm: (note: string) => void };
export function QuoteComment({ text, onClose, onConfirm }: QuoteCommentProps) {
  const { t } = useTranslation();
  const [note, setNote] = useState("");
  return <Modal className="pi-quote-comment" opened onClose={onClose} title={t("transcript.selection.comment")} returnFocus={false} centered>
    <Stack gap="sm">
      <Text size="sm" c="dimmed" lineClamp={4} style={{ overflowWrap: "anywhere" }}>{text}</Text>
      <Textarea data-autofocus autosize minRows={2} maxRows={8} value={note} aria-label={t("transcript.selection.comment")}
        placeholder={t("transcript.selection.prompt")} onChange={event => setNote(event.currentTarget.value)} />
      <Group justify="flex-end">
        <Button variant="subtle" onClick={onClose}>{t("transcript.selection.cancel")}</Button>
        <Button disabled={!note.trim()} data-action="confirm-comment" onClick={() => onConfirm(note)}>{t("transcript.selection.confirm")}</Button>
      </Group>
    </Stack>
  </Modal>;
}
