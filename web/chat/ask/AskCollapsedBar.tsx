import { wireText } from "../../workbench/payloads/wire-text.ts";
import { useTranslation } from "react-i18next";
import { Group, Text, UnstyledButton } from "@mantine/core";
import { IconChevronUp } from "@tabler/icons-react";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import { Countdown } from "../extension-ui/Countdown.tsx";
import { blankDraft } from "./answers/blank-draft.ts";
import { effectiveAnswer } from "./answers/effective-answer.ts";
import { isAnswered } from "./answers/is-answered.ts";
import { saved } from "./ask-draft-memory.ts";
import type { AskPrompt } from "./ask-types.ts";

type AskCollapsedBarProps = { prompt: AskPrompt; sessionKey: string; onExpand: () => void };

/** Compact restore strip kept above the composer while an ask card is collapsed with its draft intact. */
export function AskCollapsedBar({ prompt, sessionKey, onExpand }: AskCollapsedBarProps) {
  const { t } = useTranslation();
  const id = String(prompt.id);
  const questions = prompt.questions ?? [];
  const stored = saved.get(saved.keyOf(sessionKey, id));
  const answered = stored
    ? questions.filter((question) => isAnswered(effectiveAnswer(question, stored.drafts[question.id] ?? blankDraft()))).length
    : 0;
  const detail = questions.length > 1
    ? (answered > 0 ? t("ask.collapsed.progress", { answered, count: questions.length }) : t("ask.collapsed.questions", { count: questions.length }))
    : (questions[0] ? wireText(questions[0], questions[0].question) : "");

  return (
    <UnstyledButton
      type="button"
      className="pi-ask-collapsed"
      data-ask-collapsed={id}
      data-action="ask-expand"
      aria-label={t("ask.collapsed.expand")}
      onClick={onExpand}
    >
      <Group justify="space-between" wrap="nowrap" gap={10} miw={0} w="100%">
        <Group gap={8} wrap="nowrap" miw={0} flex="1 1 auto">
          <StatusDot tone="warn" size={7} />
          <Text span size="xs" fw={600} flex="none">{t("ask.collapsed.label")}</Text>
          {detail ? <Text span size="xs" c="dimmed" truncate="end" miw={0}>{detail}</Text> : null}
        </Group>
        <Group gap={6} wrap="nowrap" flex="none">
          <Countdown expiresAt={prompt.expiresAt} label={(seconds) => t("ask.collapsed.seconds", { count: seconds })} />
          <Text span size="xs" fw={600} className="pi-ask-collapsed-cta">{t("ask.collapsed.action")}</Text>
          <IconChevronUp size={15} stroke={1.9} />
        </Group>
      </Group>
    </UnstyledButton>
  );
}
