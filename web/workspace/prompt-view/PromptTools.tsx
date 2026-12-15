import { useTranslation } from "react-i18next";
import { Group, Stack, Text, UnstyledButton } from "@mantine/core";
import { useState } from "react";
import type { CapturedRequest, PromptDiff, PromptToolsPart } from "../../../src/gateway/wire/web-types.ts";
import { useEditorContext } from "../file-editor/use-editor-context.ts";
import { changeMark } from "./change-mark.ts";
import { PromptSection } from "./PromptSection.tsx";
import { PromptText } from "./PromptText.tsx";
import { readableJson } from "./readable-json.ts";

type PromptToolsProps = { latest: CapturedRequest; diff: PromptDiff | null };

/** The tools of the request: name, sizes and what changed since the previous request; a row opens the declaration as the provider received it (read once, on the first opening). */
export function PromptTools({ latest, diff }: PromptToolsProps) {
  const { t } = useTranslation();
  const { loadPromptPart } = useEditorContext();
  const [open, setOpen] = useState<string | null>(null);
  const [part, setPart] = useState<PromptToolsPart | "error" | null>(null);
  const { tools } = latest;
  if (!tools) return null;
  const delta = diff?.tools ?? null;
  const summary = delta?.reordered ? t("prompt.tools.reordered", { count: tools.length }) : t("prompt.tools.summary", { count: tools.length });
  const toggle = (name: string) => {
    setOpen(open === name ? null : name);
    if (part === null) void loadPromptPart<PromptToolsPart>("tools").then(setPart, () => setPart("error"));
  };
  const detail = (name: string) => {
    if (part === null) return <Text size="xs" c="dimmed" px={8}>{t("prompt.tools.loading")}</Text>;
    const tool = part === "error" ? undefined : part.tools.find((entry) => entry.name === name);
    if (!tool) return <Text size="xs" c="dimmed" px={8}>{t("prompt.tools.missing")}</Text>;
    return <Stack gap={2} data-field="declaration">
      <Text size="xs" c="dimmed" px={8} data-field="exposure">{t("prompt.tools.exposure", { value: tool.exposure ?? t("prompt.tools.unknown") })}</Text>
      <PromptText text={readableJson(tool.declaration)} copy={JSON.stringify(tool.declaration, null, 2)} />
    </Stack>;
  };
  return <PromptSection title={t("prompt.tools.title")} summary={summary} field="tools">
    {tools.map((tool) => <div key={tool.name} data-tool-name={tool.name}>
      <UnstyledButton className="pi-prompt-row" w="100%" px={8} py={5} aria-expanded={open === tool.name} onClick={() => toggle(tool.name)}>
        <Group gap={10} wrap="nowrap">
          <Text size="sm" truncate flex={1}>{tool.name}</Text>
          <Text size="xs" c="dimmed" data-field="mark">{changeMark(delta, tool.name) ?? ""}</Text>
          <Text size="xs" c="dimmed" ta="right">{t("prompt.tools.details", { description: tool.descriptionChars.toLocaleString(), parameters: tool.parametersChars.toLocaleString() })}</Text>
        </Group>
      </UnstyledButton>
      {open === tool.name ? detail(tool.name) : null}
    </div>)}
    {(delta?.removed ?? []).map((tool) => <Group key={tool.key} gap={10} wrap="nowrap" px={8} py={5} data-tool-name={tool.key} data-removed="true">
      <Text size="sm" truncate flex={1} c="dimmed">{tool.key}</Text>
      <Text size="xs" c="dimmed">{t("prompt.tools.removed")}</Text>
    </Group>)}
  </PromptSection>;
}
