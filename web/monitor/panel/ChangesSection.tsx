import { useTranslation } from "react-i18next";
import { Flex, Group, Text } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import type { StampedMonitor } from "../readings/monitor-types.ts";
import { sampleAgeSeconds } from "../readings/sample-age-seconds.ts";
import { Count } from "./Count.tsx";
import { SectionTitle } from "./SectionTitle.tsx";
import { STATUS_LETTERS } from "./monitor-panel-constants.ts";

type ChangesSectionProps = { monitor: StampedMonitor | undefined; now: number; onOpen: (path: string) => void };

export function ChangesSection({ monitor, now, onOpen }: ChangesSectionProps) {
  const { t } = useTranslation();
  const changes = monitor?.changes;
  const age = sampleAgeSeconds(monitor, changes, now);
  if (!changes) {
    return <section className="pi-monitor-section" id="monitor-changes" data-status="none" aria-label={t("monitor.changes.emptyLabel")}><SectionTitle>{t("monitor.changes.emptyTitle")}</SectionTitle><Text size="xs" c="dimmed">{t("monitor.changes.empty")}</Text></section>;
  }
  const git = changes.source === "git";
  // Why the agent source applies: git says "no repository here" (none) or could not decide at all (unavailable).
  const gitState = git ? "repo" : changes.gitUnavailable ? "unavailable" : "none";
  return <section className="pi-monitor-section" id="monitor-changes" data-status="ok" data-source={changes.source} data-git={gitState} data-count={changes.files.length} aria-label={git ? t("monitor.changes.gitLabel") : t("monitor.changes.volumeLabel")}>
    <SectionTitle>{git ? t("monitor.changes.gitTitle") : t("monitor.changes.volumeTitle")} <span className="pi-monitor-summary"><Count added={changes.added} removed={changes.removed} /></span></SectionTitle>
    <Group gap="4px 10px" className="pi-monitor-facts">
      <span id="monitor-files-count"><span data-count={changes.files.length}>{t("monitor.changes.files", { count: changes.files.length })}</span>{changes.truncated ? t("monitor.changes.partial") : ""}</span>
      <span className="pi-monitor-basis" data-basis={git ? "git" : "volume"} data-git={gitState} data-reason={changes.gitReason} title={gitState === "unavailable" ? changes.gitReason : undefined}>{git ? t("monitor.changes.uncommitted") : gitState === "unavailable" ? t("monitor.changes.unavailable") : t("monitor.changes.notRepository")}</span>
    </Group>
    {changes.error ? <InlineAlert className="pi-monitor-error">{changes.error}</InlineAlert> : null}
    {changes.files.length ? <Flex component="ul" direction="column" className="pi-monitor-files">
      {changes.files.map((file) => <li key={file.path}>
        <button type="button" data-action="open-diff" data-path={file.path} data-status={file.status} title={file.path} onClick={() => onOpen(file.path)}>
          <span className="pi-monitor-status">{STATUS_LETTERS[file.status] ?? file.status}</span>
          <span className="pi-monitor-path">{file.path}</span>
          <span className="pi-monitor-counts">{file.binary ? t("monitor.changes.binary") : <Count added={file.added} removed={file.removed} />}</span>
        </button>
      </li>)}
    </Flex> : null}
    {age !== null ? <span className="pi-monitor-age" id="monitor-changes-age" data-seconds={age}>{t("monitor.changes.age", { count: age })}</span> : null}
  </section>;
}
