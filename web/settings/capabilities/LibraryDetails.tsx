import { useTranslation } from "react-i18next";
import type { LibraryEntry } from "./capability-types.ts";
import { StaticMarkdown } from "../../chat/markdown/StaticMarkdown.jsx";
import { Group } from "@mantine/core";
import { rowActions } from "./library-actions.ts";
import { Button } from "@mantine/core";
import { operationLabels } from "./library-actions.ts";
import { statusLabels } from "./library-actions.ts";
import "./library-details.css";
type LibraryDetailsProps = { entry: LibraryEntry; kind: "tools" | "skills"; busy: boolean; onAction: (action: string, entry: LibraryEntry) => void };

export function LibraryDetails({ entry, kind, busy, onAction }: LibraryDetailsProps) {
  const { t } = useTranslation();
  const skill = kind === "skills";
  return <>
    <header className="library-entry-header">
      <p data-status={entry.status} data-manual={String(entry.manual)} data-version={entry.version}>{Object.hasOwn(statusLabels, entry.status) ? t(statusLabels[entry.status as keyof typeof statusLabels]) : entry.status}{entry.manual ? t("capabilities.library.manual") : ""}{entry.version ? ` · v${entry.version}` : ""}</p>
      <div className="library-entry-facts">
        <span data-field="distinct-sessions" data-count={entry.distinctSessions}>{entry.distinctSessions == null ? t("capabilities.library.sessionsMissing") : t("capabilities.library.sessions", { count: entry.distinctSessions })}</span>
        {!skill ? <span data-field="successful-calls" data-count={entry.successfulCalls}>{entry.successfulCalls == null ? t("capabilities.library.callsMissing") : t("capabilities.library.calls", { count: entry.successfulCalls })}</span> : null}
        <span data-last-used={entry.lastUsedAt || ""}>{entry.lastUsedAt ? t("capabilities.library.lastUsed", { date: new Date(entry.lastUsedAt).toLocaleString() }) : t("capabilities.library.never")}</span>
      </div>
    </header>
    {skill ? <>
      <dl id="skill-evidence-detail" data-name={entry.name}><dt>{t("capabilities.library.applicability")}</dt><dd id="skill-when-to-use">{entry.whenToUse}</dd><dt>{t("capabilities.library.evidence")}</dt><dd id="skill-evidence">{entry.evidence}</dd></dl>
      <StaticMarkdown text={entry.body ?? ""} className="library-skill-content" />
      {entry.files?.length ? <ul id="skill-files">{entry.files.map((file) => <li key={file}>{file}</li>)}</ul> : null}
    </> : <>
      <dl id="tool-metadata"><dt>{t("capabilities.library.reason")}</dt><dd id="tool-reason">{entry.reason}</dd><dt>{t("capabilities.library.signature")}</dt><dd data-field="signature"><code>{entry.signature}</code></dd><dt>{t("capabilities.library.description")}</dt><dd data-field="docstring">{entry.docstring || ""}</dd></dl>
      <pre id="tool-source"><code>{entry.source}</code></pre>
    </>}
    <Group id={`${kind}-actions`} gap="xs">
      {rowActions(entry).map((action) => <Button key={action} id={`${kind}-${action}`} data-action={action} data-name={entry.name} size="xs" disabled={busy} color={action === "delete" ? "red" : undefined} variant="default" onClick={() => onAction(action, entry)}>{t(operationLabels[action])}</Button>)}
    </Group>
  </>;
}
