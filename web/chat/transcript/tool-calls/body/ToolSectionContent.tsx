import { useTranslation } from "react-i18next";
import { useContext, useState, type MouseEvent, type ReactNode } from "react";
import { ActionIcon, Flex, Text, UnstyledButton } from "@mantine/core";
import { IconChevronRight, IconCopy } from "@tabler/icons-react";
import { copyLiteral } from "../../../clipboard/copy-literal.ts";
import { CodeBlock } from "../../../code/CodeBlock.tsx";
import { useFeedback } from "../../messages/use-feedback.ts";
import { PresentationContext } from "../../presentation-context.ts";

type ToolSectionContentProps = {
  label: string; detail?: ReactNode; text?: string; preview?: boolean; formatted?: boolean; fixed?: boolean; children: ReactNode;
};

// The enclosing details stays mounted when a foreground call yields to a background cell.
// `fixed` heads an always-open section: no disclosure, and the label only names the copy action.
export function ToolSectionContent({ label, detail, text, preview, formatted, fixed, children }: ToolSectionContentProps) {
  const { t } = useTranslation();
  const context = useContext(PresentationContext);
  const [raw, setRaw] = useState(false);
  const [feedback, setFeedback] = useFeedback();
  const copy = async () => setFeedback(await copyLiteral(text) ? preview ? t("toolCalls.section.copiedPreview") : t("toolCalls.section.copied") : t("toolCalls.section.failed"));
  const copyLabel = preview ? t("toolCalls.section.copyPreview", { label }) : t("toolCalls.section.copyOriginal", { label });
  return <>
    <Flex component={fixed ? "div" : "summary"} className={fixed ? "pi-io-heading" : undefined} align="center" gap={5} py={1} fz={11.5}
      data-detail={Boolean(detail || formatted || feedback) || undefined} onClick={fixed ? undefined : (event: MouseEvent<HTMLElement>) => {
        if (!event.defaultPrevented) context?.preserveDisclosure(event.currentTarget);
      }}>
      {fixed ? null : <IconChevronRight size={12} stroke={1.65} aria-hidden="true" />}
      {fixed ? null : <Text component="span" fz="inherit" fw={400}>{label}</Text>}
      <Text component="span" fz={11} flex={1} miw={0} truncate>{detail}</Text>
      {feedback ? <Text component="span" role="status" fz={11}>{feedback}</Text> : null}
      {formatted && text ? <UnstyledButton type="button" data-action="toggle-tool-raw" aria-pressed={raw} px={6} py={3} fz={11}
        onClick={(event) => { event.preventDefault(); context?.preserveDisclosure(event.currentTarget); setRaw(!raw); }}>
        {raw ? t("toolCalls.section.result") : preview ? t("toolCalls.section.preview") : t("toolCalls.section.original")}
      </UnstyledButton> : null}
      {text ? <ActionIcon type="button" variant="subtle" color="gray" size="sm" data-action="copy-tool-text" data-preview={preview || undefined}
        aria-label={copyLabel} title={copyLabel} onClick={(event) => { event.preventDefault(); void copy(); }}>
        <IconCopy size={14} />
      </ActionIcon> : null}
    </Flex>
    {formatted && raw && text ? <CodeBlock output code={text} /> : children}
  </>;
}
