import { useContext } from "react";
import { useTranslation } from "react-i18next";
import { Button, Group, Text } from "@mantine/core";
import { PresentationContext } from "../../transcript/presentation-context.ts";
import { quoteSource, type QuoteReference } from "../../references/quote-source.ts";
import { ActivityPopover } from "../ActivityPopover.tsx";

type QuotePreviewProps = { reference: QuoteReference; number: number; note?: string; edit?: () => void; remove?: () => void };

export function QuotePreview({ reference, number, note, edit, remove }: QuotePreviewProps) {
  const { t } = useTranslation();
  const view = useContext(PresentationContext);
  const { sessionId, entryId } = reference;
  const label = t("composer.quote.number", { number });
  return <span style={{ order: number }}>
    <ActivityPopover name="quote" label={label} trigger={number} quoteNumber={number}>
      {(close) => <>
        <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>{reference.text}</Text>
        {note && <Text size="sm" mt="xs" c="dimmed" style={{ whiteSpace: "pre-wrap" }}>{note}</Text>}
        <Group gap={5} mt="xs">
          {view && sessionId && entryId && <Button type="button" variant="subtle" size="compact-sm" data-action="jump-reference" onClick={() => close(() => {
            void view.revealSource(sessionId, entryId, reference);
          })}>{reference[quoteSource] ? t("composer.activity.source") : t("composer.quote.message")}</Button>}
          {edit && <Button type="button" variant="subtle" size="compact-sm" onClick={() => close(edit)}>{remove ? t("composer.quote.modify") : t("composer.quote.retrieve")}</Button>}
          {remove && <Button type="button" variant="subtle" size="compact-sm" ml="auto" data-action="remove-reference" onClick={() => close(remove)}>{t("composer.quote.discard")}</Button>}
        </Group>
      </>}
    </ActivityPopover>
  </span>;
}
