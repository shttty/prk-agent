import { useTranslation } from "react-i18next";
import "../tool-calls/tool-calls.css";
import "./thinking.css";
import { useContext } from "react";
import type { ReasoningMessagePartProps } from "@assistant-ui/react";
import { useAui } from "@assistant-ui/react";
import { IconBrain } from "@tabler/icons-react";
import { IconChevronRight } from "@tabler/icons-react";
import { StaticMarkdown } from "../../markdown/StaticMarkdown.tsx";
import { PresentationContext } from "../presentation-context.ts";
import { presentationKey } from "../presentation/presentation-key.ts";
import { readDisclosure } from "../presentation/read-disclosure.ts";
import { useProcessDisclosure } from "../presentation/use-process-disclosure.ts";
import { partIndex } from "../part-index.ts";
import { thinkingPreview } from "./thinking-preview.ts";
/** A model thinking block: one collapsed row in the turn's process fold, shaped like a tool row; opens to the full text. */
export function ThinkingPart({ text, status }: ReasoningMessagePartProps) {
  const { t } = useTranslation();
  const context = useContext(PresentationContext);
  const aui = useAui();
  const key = presentationKey(context?.sessionId, `turn:${aui.message.getState().id}:reasoning-${partIndex(aui)}`);
  const open = readDisclosure(context?.openedTools, key, { defaultOpen: context?.expandThinking });
  const { details, toggle, active } = useProcessDisclosure(key, open);
  const streaming = status?.type === "running";
  const preview = open ? "" : thinkingPreview(text, streaming);
  return (
    <details className="pi-thinking" {...details} data-state={streaming ? "running" : "done"}>
      <summary onClick={toggle}>
        <span className="pi-tool-state" aria-hidden="true"><IconBrain size={14} stroke={1.8} /></span>
        <span className="pi-tool-title"><strong className="tool-name">{t("transcript.thinking.title")}</strong>{preview ? <span className="pi-thinking-preview">{preview}</span> : null}</span>
        <IconChevronRight className="pi-tool-caret" size={16} stroke={2.2} aria-hidden="true" />
      </summary>
      {active ? <StaticMarkdown className="pi-thinking-body" text={text} />
        : <div className="pi-thinking-body pi-markdown pi-thinking-source">{text}</div>}
    </details>
  );
}
