import { useContext, useState, type MouseEvent, type ReactNode } from "react";
import { ActionIcon, Flex, Text, UnstyledButton } from "@mantine/core";
import { IconChevronRight, IconCopy } from "@tabler/icons-react";
import { copyLiteral } from "../../../clipboard/copy-literal.ts";
import { CodeBlock } from "../../../code/CodeBlock.tsx";
import { useFeedback } from "../../messages/use-feedback.ts";
import { PresentationContext } from "../../presentation-context.ts";

type ToolSectionContentProps = {
  label: string; detail?: ReactNode; text?: string; preview?: boolean; formatted?: boolean; children: ReactNode;
};

// The enclosing details stays mounted when a foreground call yields to a background cell.
export function ToolSectionContent({ label, detail, text, preview, formatted, children }: ToolSectionContentProps) {
  const context = useContext(PresentationContext);
  const [raw, setRaw] = useState(false);
  const [feedback, setFeedback] = useFeedback();
  const copy = async () => setFeedback(await copyLiteral(text) ? preview ? "已复制预览" : "已复制" : "复制失败，请手动复制");
  const copyLabel = `复制${label}${preview ? "预览" : "原文"}`;
  return <>
    <Flex component="summary" align="center" gap={7} py={5} fz={12} onClick={(event: MouseEvent<HTMLElement>) => {
      if (!event.defaultPrevented) context?.preserveDisclosure(event.currentTarget);
    }}>
      <IconChevronRight size={14} aria-hidden="true" />
      <Text component="span" fz="inherit" fw={500}>{label}</Text>
      <Text component="span" fz={11} flex={1} miw={0} truncate>{detail}</Text>
      {feedback ? <Text component="span" role="status" fz={11}>{feedback}</Text> : null}
      {formatted && text ? <UnstyledButton type="button" data-action="toggle-tool-raw" aria-pressed={raw} px={6} py={3} fz={11}
        onClick={(event) => { event.preventDefault(); context?.preserveDisclosure(event.currentTarget); setRaw(!raw); }}>
        {raw ? "返回结果" : preview ? "原文预览" : "查看原文"}
      </UnstyledButton> : null}
      {text ? <ActionIcon type="button" variant="subtle" color="gray" size="sm" data-action="copy-tool-text" data-preview={preview || undefined}
        aria-label={copyLabel} title={copyLabel} onClick={(event) => { event.preventDefault(); void copy(); }}>
        <IconCopy size={14} />
      </ActionIcon> : null}
    </Flex>
    {formatted && raw && text ? <CodeBlock output code={text} /> : children}
  </>;
}
