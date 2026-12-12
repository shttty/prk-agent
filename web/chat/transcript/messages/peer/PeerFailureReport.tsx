import type { PeerBody } from "./project-peer-body.ts";
import StatusDot from "../../../../design-system/status-dot/StatusDot.tsx";
export function PeerFailureReport({ report }: { report: Extract<PeerBody, { kind: "failure" }> }) {
  return <div className="pi-peer-report" data-peer-report="failure">
    <p className="pi-peer-failure-summary" title={report.summary}><StatusDot tone={report.status === "failed" ? "error" : "warn"} size={6} /><span>{report.summary}</span></p>
  </div>;
}
