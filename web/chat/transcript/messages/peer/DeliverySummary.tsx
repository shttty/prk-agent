import "./peer-message.css";
import { memo } from "react";
import { StaticMarkdown } from "../../../markdown/StaticMarkdown.tsx";
import { highlightResultReferences } from "./highlight-result-references.ts";

// A sibling's elapsed timer can update the spawn panel every second without changing this report.
export const DeliverySummary = memo(function DeliverySummary({ text }: { text: string }) {
  return <StaticMarkdown text={text} rehypePlugins={[highlightResultReferences]} />;
});
