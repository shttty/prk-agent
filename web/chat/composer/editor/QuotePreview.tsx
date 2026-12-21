import { useContext } from "react";
import { useTranslation } from "react-i18next";
import { Badge, Button, Group, Text } from "@mantine/core";
import { IconArrowBackUp, IconMessageCircle, IconPencil, IconX } from "@tabler/icons-react";
import { PresentationContext } from "../../transcript/presentation-context.ts";
import { quoteSource, type QuoteReference } from "../../references/quote-source.ts";
import { ActivityPopover } from "../ActivityPopover.tsx";

type QuotePreviewProps = { reference: QuoteReference; number: number; edit?: () => void; remove?: () => void };

export function QuotePreview({ reference, number, edit, remove }: QuotePreviewProps) {
  const { t } = useTranslation();
  const view = useContext(PresentationContext);
  const { sessionId, entryId, note } = reference;
  const label = t("composer.quote.number", { number });
  return <span style={{ order: number }}>
    <ActivityPopover name="quote" label={label} quoteNumber={number} trigger={<Badge component="span" variant="light" color="accent" radius="xl" h={24} miw={34} px={10} fz={12} fw={600} tt="none">
      <Text span inherit opacity={0.55} fw={500}>#</Text>{number}
    </Badge>}>
      {(close) => <>
        <Group wrap="nowrap" align="flex-start" gap={10} c="var(--pi-accent-strong)">
          <Badge bg="var(--pi-accent-strong)" c="var(--pi-bg)" radius={7} miw={20} h={20} px={4} flex="none">{number}</Badge>
          <Text size="sm" miw={0} c="inherit" style={{ whiteSpace: "pre-wrap" }}>{reference.text}</Text>
        </Group>
        {note && <Group wrap="nowrap" align="flex-start" gap={10} mt="xs">
          <IconMessageCircle size={20} stroke={1.5} color="var(--pi-muted)" style={{ flexShrink: 0 }} />
          <Text size="sm" miw={0} c="inherit" style={{ whiteSpace: "pre-wrap" }}>{note}</Text>
        </Group>}
        <Group className="pi-quote-actions" gap={2} mt="xs">
          {view && sessionId && entryId && <Button type="button" variant="subtle" size="compact-sm" leftSection={<IconArrowBackUp size={14} />} data-action="jump-reference" onClick={() => close(() => {
            void view.revealSource(sessionId, entryId, reference);
          })}>{reference[quoteSource] ? t("composer.activity.source") : t("composer.quote.message")}</Button>}
          {edit && <Button type="button" variant="subtle" size="compact-sm" leftSection={<IconPencil size={14} />} onClick={() => close(edit)}>{remove ? t("composer.quote.modify") : t("composer.quote.retrieve")}</Button>}
          {remove && <Button type="button" variant="subtle" size="compact-sm" ml="auto" c="var(--pi-muted)" leftSection={<IconX size={14} />} data-action="remove-reference" onClick={() => close(remove)}>{t("composer.quote.discard")}</Button>}
        </Group>
      </>}
    </ActivityPopover>
  </span>;
}
