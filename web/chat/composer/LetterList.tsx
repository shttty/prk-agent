import { useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActionIcon, Button, Group, Stack, Text } from "@mantine/core";
import { IconChevronRight, IconCopy, IconMail, IconQuote } from "@tabler/icons-react";
import { activeLanguage } from "../../i18n/language-preference.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { useWorkbenchStore } from "../../workbench/subscription/use-workbench-store.ts";
import { quoteSource } from "../references/quote-source.ts";
import { sessionTitle } from "../../sessions/session-title.ts";
import type { TranscriptMessage } from "../conversation/conversation-types.ts";
import { PresentationContext } from "../transcript/presentation-context.ts";
import { attachQuote } from "../transcript/messages/quotes/attach-quote.ts";
import { copyLiteral } from "../clipboard/copy-literal.ts";

const clock = new Intl.DateTimeFormat(activeLanguage, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

type LetterListProps = { letters: TranscriptMessage[]; close: (next: () => void) => void };

export function LetterList({ letters, close }: LetterListProps) {
  const { t } = useTranslation();
  const view = useContext(PresentationContext);
  const store = useWorkbenchStore();
  const sessions = useWorkbench((state) => state.sessions);
  const [feedback, setFeedback] = useState("");
  if (!letters.length) return <Text size="sm" c="dimmed">{t("composer.activity.noLetters")}</Text>;
  return <Stack gap={4}>
    <Group className="pi-letter-heading" gap={9} pb={10}>
      <IconMail size={16} />{t("composer.activity.letters", { count: letters.length })}
    </Group>
    {letters.map(({ id, metadata: { custom } }) => {
      const peer = custom.peerMessage;
      if (!peer) return null;
      const row = sessions.get(peer.sender);
      const name = row ? sessionTitle(row) : peer.label || peer.sender;
      const text = peer.report.kind === "text" ? custom.copyText : peer.report.summary || custom.copyText;
      return <details className="pi-activity-item" key={id} data-letter-id={id}>
        <summary>
          <Group gap={6} wrap="nowrap">
            <b>{name}</b>
            {custom.sdkTimestamp != null && <time>{clock.format(custom.sdkTimestamp)}</time>}
            <IconChevronRight size={14} stroke={1.5} />
          </Group>
          <Text component="span" className="pi-letter-preview" lineClamp={2} mt={4} fz="inherit" lh={1.65}>{text}</Text>
        </summary>
        <Text size="sm" lh={1.75} c="var(--pi-ink-2)" style={{ whiteSpace: "pre-wrap" }}>{text}</Text>
        <Group className="pi-letter-actions" gap={5} mt={8}>
          {text && view && <ActionIcon type="button" variant="subtle" aria-label={t("transcript.selection.quote")} onClick={() => {
            close(() => attachQuote(view.actions, store.getSnapshot(), text, "peer", custom.entrySessionId, custom.entryId, undefined, { messageId: id }));
          }}><IconQuote size={16} /></ActionIcon>}
          {text && <ActionIcon type="button" variant="subtle" aria-label={t("transcript.actions.copy")} onClick={() => void copyLiteral(text).then((ok) => setFeedback(ok ? t("transcript.actions.copied") : t("transcript.actions.failed")))}><IconCopy size={16} /></ActionIcon>}
          {view && custom.entryId && <Button ml="auto" type="button" size="compact-xs" variant="subtle" onClick={() => {
            close(() => { if (custom.entrySessionId) void view.revealSource(custom.entrySessionId, custom.entryId, { type: "message", source: "user", [quoteSource]: { messageId: id } }); });
          }}>{t("composer.activity.source")}</Button>}
          {view && row && <Button type="button" size="compact-xs" variant="subtle" onClick={() => { close(() => { void view.actions.selectSession(peer.sender); }); }}>{t("composer.activity.visit")}</Button>}
        </Group>
      </details>;
    })}
    {feedback && <Text role="status" size="xs">{feedback}</Text>}
  </Stack>;
}
