import { activeLanguage } from "../../../../i18n/language-preference.ts";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { PeerBody } from "./project-peer-body.ts";
import { Text } from "@mantine/core";
import NoteAccordion from "../../../../design-system/note-accordion/NoteAccordion.tsx";
import { DeliverySummary } from "./DeliverySummary.tsx";
import { FoldedContent } from "../FoldedContent.tsx";
import { PeerArtifacts } from "./PeerArtifacts.tsx";
import { PeerPatchStats } from "./PeerPatchStats.tsx";
type ResultReport = Extract<PeerBody, { kind: "result" }>;
const time = new Intl.DateTimeFormat(activeLanguage, { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
/** A child's delivered result: summary preview by default; artifacts, patch stats and ids once expanded. */
export function PeerResultReport({ report, messageId }: { report: ResultReport; messageId: string }) {
  const { t } = useTranslation();
  const more = <div className="pi-peer-report-more">
    {report.artifacts.length ? <PeerArtifacts artifacts={report.artifacts} messageId={messageId} /> : null}
    {report.patchStats ? <NoteAccordion className="pi-peer-patch" title={t("transcript.result.stats")}><PeerPatchStats stats={report.patchStats} /></NoteAccordion> : null}
    <Text className="pi-peer-meta" size="xs">{meta(t, report)}</Text>
  </div>;
  return <div className="pi-peer-report" data-peer-report="result">
    <FoldedContent compact more={more} revision={report.summary}>
      <DeliverySummary text={report.summary} />
    </FoldedContent>
  </div>;
}

function meta(t: TFunction, { taskId, resultId, startedAt, finishedAt }: ResultReport) {
  const parts = [`task ${taskId.slice(0, 8)}`, `result ${resultId.slice(0, 8)}`];
  if (finishedAt !== null) parts.push(t("transcript.result.finished", { time: time.format(finishedAt) }));
  if (finishedAt !== null && startedAt !== null && finishedAt >= startedAt) parts.push(t("transcript.result.elapsed", { count: Math.max(1, Math.round((finishedAt - startedAt) / 60_000)) }));
  return parts.join(t("transcript.result.separator"));
}
