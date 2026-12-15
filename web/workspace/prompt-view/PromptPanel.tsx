import { useTranslation } from "react-i18next";
import { Button, DownloadTrigger, Group, Loader, Stack, Text } from "@mantine/core";
import { IconDownload, IconRefresh } from "@tabler/icons-react";
import type { DockviewPanelApi } from "dockview-react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { useVisible } from "../editor-dock/use-visible.ts";
import { useEditorContext } from "../file-editor/use-editor-context.ts";
import { PromptMessages } from "./PromptMessages.tsx";
import { PromptSystem } from "./PromptSystem.tsx";
import { PromptTools } from "./PromptTools.tsx";
import { usePromptReport } from "./use-prompt-report.ts";
import "../file-editor/file-editor.css";
import "./prompt-view.css";

/** The debug tool that shows what the session last sent to its model: system sections, tools and messages, each compared with the request before it. Read when first shown and on refresh. */
export function PromptPanel({ api }: { api: DockviewPanelApi }) {
  const { t } = useTranslation();
  const { state, reload } = usePromptReport(useVisible(api));
  const { loadPromptPart } = useEditorContext();
  const report = state.status === "ok" ? state.report : null;
  const latest = report?.latest ?? null;
  const summary = latest ? t("prompt.panel.summary", { seq: latest.seq, time: new Date(latest.at).toLocaleTimeString(), model: latest.model, count: latest.payloadChars, size: latest.payloadChars.toLocaleString(), change: report?.diff?.modelChanged ? t("prompt.panel.modelChanged") : "" }) : "";
  const requestJson = async () => {
    const { payload } = await loadPromptPart<{ payload: unknown }>("raw");
    return `${JSON.stringify(payload, null, 2)}\n`;
  };
  return <section className="pi-file pi-prompt" data-panel="prompt" data-status={state.status} aria-label={t("prompt.panel.label")}>
    <Group className="pi-prompt-bar" gap={8} wrap="nowrap" px={12} h={34}>
      <Text size="xs" c="dimmed" truncate flex={1} data-field="summary" data-seq={latest?.seq}>{summary}</Text>
      <DownloadTrigger data={requestJson} fileName={latest ? `prompt-request-${latest.seq}.json` : undefined} mimeType="application/json"
        onError={(error) => console.warn(new Date().toISOString(), t("prompt.panel.failed"), error)}>
        {({ download, loading }) => latest ? <Button data-action="download-prompt" size="compact-xs" variant="subtle" color="gray"
          leftSection={<IconDownload size={12} />} loading={loading} onClick={download}>{t("prompt.panel.download")}</Button> : null}
      </DownloadTrigger>
      <Button data-action="reload-prompt" size="compact-xs" variant="subtle" color="gray" leftSection={<IconRefresh size={12} />} loading={state.status === "loading"} onClick={reload}>{t("prompt.panel.refresh")}</Button>
    </Group>
    <div className="pi-prompt-body">
      {state.status === "error" ? <InlineAlert>{state.message}</InlineAlert>
        : !report ? <div className="pi-file-empty"><Loader size="sm" /></div>
        : !latest ? <Text size="sm" c="dimmed" p="md" data-empty="true">{t("prompt.panel.empty")}</Text>
        : <Stack gap="lg" py="md">
          <PromptSystem latest={latest} diff={report.diff} />
          <PromptTools key={latest.seq} latest={latest} diff={report.diff} />
          <PromptMessages key={latest.seq} latest={latest} diff={report.diff} />
          {latest.repeats > 0 ? <Text size="xs" c="dimmed" px={20}>{t("prompt.panel.repeats", { count: latest.repeats })}</Text> : null}
        </Stack>}
    </div>
  </section>;
}
