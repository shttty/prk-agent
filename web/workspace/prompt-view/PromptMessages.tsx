import { useTranslation } from "react-i18next";
import { Button, SimpleGrid, Stack, Text } from "@mantine/core";
import { useState } from "react";
import type { CapturedRequest, MessageChange, PromptDiff } from "../../../src/gateway/wire/web-types.ts";
import { messageMark } from "./message-mark.ts";
import { PromptMessageRow } from "./PromptMessageRow.tsx";
import { PromptSection } from "./PromptSection.tsx";
import { usePromptMessages } from "./use-prompt-messages.ts";

type PromptMessagesProps = { latest: CapturedRequest; diff: PromptDiff | null };

/** The conversation: its count, and whether every earlier message is still in place (the prompt cache's condition). When it is not, the first message that differs is shown as it was and as it is. */
export function PromptMessages({ latest, diff }: PromptMessagesProps) {
  const { t } = useTranslation();
  const { messages } = latest;
  const { state, loadEarlier, loadingEarlier } = usePromptMessages(messages?.count ?? 0, latest.seq);
  const [toggled, setToggled] = useState<ReadonlySet<number>>(new Set());
  if (!messages) return null;
  const change = diff?.messages ?? null;
  const flip = (index: number) => setToggled((current) => { const next = new Set(current); if (!next.delete(index)) next.add(index); return next; });
  return <PromptSection title={t("prompt.messages.title")} summary={t("prompt.messages.summary", { count: messages.count, total: messages.count.toLocaleString(), chars: messages.chars.toLocaleString() })} field="messages">
    <Stack gap={8} px={8} data-prefix-stable={change ? String(change.prefixStable) : undefined} data-first-change={change?.firstChange ? change.firstChange.index : undefined}>
      <Text size="sm">{!change ? t("prompt.messages.compare") : change.prefixStable ? t("prompt.messages.stable", { before: change.before, count: change.after - change.before }) : t("prompt.messages.unstable", { index: change.commonPrefix + 1, before: change.before, count: change.after })}</Text>
      {change?.firstChange ? <SimpleGrid type="container" cols={{ base: 1, "30rem": 2 }} spacing="sm">
        <Side label={t("prompt.messages.previous")} change={change.firstChange} side="before" />
        <Side label={t("prompt.messages.current")} change={change.firstChange} side="after" />
      </SimpleGrid> : null}
    </Stack>
    {state.status === "error" ? <Text size="sm" c="red" px={8}>{state.message}</Text> : state.status === "loading" && messages.count > 0 ? <Text size="xs" c="dimmed" px={8}>{t("prompt.messages.loading")}</Text> : null}
    {state.status === "ok" ? <>
      {state.loaded.first > 0 ? <Button data-action="load-earlier-messages" size="compact-xs" variant="subtle" color="gray" loading={loadingEarlier} onClick={loadEarlier}>{t("prompt.messages.earlier", { count: Math.min(state.loaded.first, 50), remaining: state.loaded.first })}</Button> : null}
      {state.loaded.messages.map((message, step) => {
        const index = state.loaded.first + step;
        // A row is open when it started open (the last user turn) and was not toggled, or the reverse.
        const open = state.loaded.opened.has(index) !== toggled.has(index);
        const outline = state.loaded.outline[step];
        return outline && <PromptMessageRow key={index} index={index} message={message} outline={outline} mark={messageMark(change, index)} open={open} onToggle={flip} />;
      })}
    </> : null}
  </PromptSection>;
}

type SideProps = { label: string; change: MessageChange; side: "before" | "after" };

function Side({ label, change, side }: SideProps) {
  const { t } = useTranslation();
  const shown = change[side];
  const cut = shown && change.offset + shown.text.length < shown.chars;
  return <Stack gap={2} data-side={side} miw={0}>
    <Text size="xs" c="dimmed">{shown ? t("prompt.messages.sideSize", { label, index: change.index + 1, count: shown.chars, size: shown.chars.toLocaleString() }) : t("prompt.messages.side", { label, index: change.index + 1 })}</Text>
    {shown ? <pre className="pi-prompt-text">{`${change.offset > 0 ? "…" : ""}${shown.text}${cut ? "…" : ""}`}</pre> : <Text size="xs" c="dimmed">{side === "after" ? t("prompt.messages.missingCurrent") : t("prompt.messages.missingPrevious")}</Text>}
  </Stack>;
}
