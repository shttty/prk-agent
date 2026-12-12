import "./tool-body.css";
import { useContext } from "react";
import { Flex } from "@mantine/core";
import { IconChevronRight } from "@tabler/icons-react";
import { PresentationContext } from "../../presentation-context.ts";
import { isPayload } from "../../../payload/is-payload.ts";
import { FoldMore } from "../../../code/FoldMore.tsx";
import { KernelCellBody } from "../kernel-cell/KernelCellBody.tsx";
import type { KernelCellView } from "../kernel-cell/kernel-cell-presentation.ts";
import { ExtensionNode } from "../../../extension-ui/ExtensionNode.tsx";
import { CodeBlock } from "../../../code/CodeBlock.tsx";
import { DiffBlock } from "../../../code/DiffBlock.tsx";
import { nestedSummary } from "../../../tool-text/nested-summary.ts";
import { askRecord } from "../../../tool-text/ask-record.ts";
import { splitReadNotice } from "../../../tool-text/split-read-notice.ts";
import { bashMeta } from "../../../tool-text/bash-meta.ts";
import { asText } from "../../../tool-text/as-text.ts";
import { NestedCalls } from "./NestedCalls.tsx";
import { AskRecord } from "./AskRecord.tsx";
import { sessionListRows } from "../../../tool-text/session-list-rows.ts";
import { SessionListResult } from "./SessionListResult.tsx";
import { ResultImages } from "./ResultImages.tsx";
import type { MouseEvent, ReactNode } from "react";
import type { Payload } from "../../../payload/is-payload.ts";
import type { ToolCallPart } from "../../../conversation/conversation-types.ts";
import type { ExtensionToolRender } from "../../../../workbench/store/extension-ui/extension-render-types.ts";
import type { parseDiff } from "../../../tool-text/parse-diff.ts";
export const NO_INPUT = "（无输入）";

type ToolBodyProps = {
  kind: string; toolCallId: string; showResultImages: boolean; args: Payload | null; code: string; output: string; outputText: string;
  result: Payload | undefined; toolState: string; parsedDiff: ReturnType<typeof parseDiff>; extensionTool: ExtensionToolRender | undefined;
  headerOnlyCall: boolean; active: boolean; contentMetadata: ToolCallPart["metadata"] | undefined; loadContent: () => Promise<unknown>;
  kernelCell: KernelCellView | null;
};


/**
 * `args` is the parsed JSON arguments (null while unreadable), `code` their text; `output` the result text and
 * `outputText` the same with the waiting/unknown placeholder; `result` the result message (carries `nestedCalls`).
 * `active` is the row's open state: syntax highlighting waits for it.
 */
export function ToolBody({ kind, toolCallId, showResultImages, args, code, output, outputText, result, toolState, parsedDiff, extensionTool, headerOnlyCall, active, contentMetadata, loadContent, kernelCell }: ToolBodyProps) {
  const context = useContext(PresentationContext);
  const inputDeferred = contentMetadata?.inputLoaded ? undefined : contentMetadata?.inputPreview;
  const outputDeferred = contentMetadata?.outputLoaded ? undefined : contentMetadata?.outputPreview;
  const inputOptions = { active, deferred: inputDeferred, loadContent };
  const outputOptions = { active, deferred: outputDeferred, loadContent };
  const nested = nestedSummary(result);
  const record = kind === "ask" ? askRecord(args, result) : null;
  const nestedNode = nested.length ? <NestedCalls calls={nested} /> : null;
  const genericInput = <CodeBlock code={code || NO_INPUT} query={args ? { name: "json" } : undefined} {...inputOptions} />;
  const plainOutput = <CodeBlock output code={outputText} tail={toolState === "error"} {...outputOptions} />;

  if (!inputDeferred && !outputDeferred && (extensionTool?.call || extensionTool?.result)) {
    return <>
      {extensionTool.call ? (headerOnlyCall ? null : <ExtensionNode node={extensionTool.call} />) : genericInput}
      {extensionTool.result ? <ExtensionNode node={extensionTool.result} /> : plainOutput}
      {nestedNode}
    </>;
  }

  const done = toolState === "done";
  const kernel = kind === "kernel_code";
  const details = kernel && isPayload(result?.details) ? result.details : undefined;
  // Historical cells may have run in a different language from the session's current one.
  const language = kernelCell?.language ?? asText(details?.language);
  const syntax = language === "bun" ? "typescript" : language === "python" ? "python" : undefined;
  const mode = kernelCell?.mode ?? asText(details?.mode);
  const input: ReactNode = kernel ? <CodeBlock code={code} query={syntax ? { name: syntax } : undefined} mode="numbers" {...inputOptions} />
    : inputDeferred ? genericInput : kind === "read" || kind === "session_list" || (done && parsedDiff) ? null
    : record ? <AskRecord record={record} />
    : kind === "bash" ? <CodeBlock code={asText(args?.command)} query={{ name: "shell" }} mode="prompt" {...inputOptions} />
    : kind === "write" ? <CodeBlock code={asText(args?.content)} query={{ filename: asText(args?.path) }} mode="numbers" {...inputOptions} />
    : genericInput;

  const imageCount = kernelCell?.imageCount ?? contentMetadata?.outputPreview?.imageCount ?? 0;
  let outputNode: ReactNode = plainOutput;
  if (kernelCell) {
    outputNode = <KernelCellBody key={`${context?.streamId}:${kernelCell.kernelId}:${kernelCell.cellId}:${toolCallId}`} cell={kernelCell} />;
  } else if (imageCount && !output) {
    outputNode = outputDeferred && context?.showImages !== false
      ? <FoldMore key={outputDeferred.version} bytes={outputDeferred.bytes} label="加载图片" rest={loadContent} /> : null;
  } else if (done && kind === "read" && output) {
    const split = outputDeferred ? { body: output, notice: "" } : splitReadNotice(output);
    const offset = Math.floor(Number(args?.offset));
    outputNode = <>
      {split.body ? <CodeBlock output code={split.body} query={{ filename: asText(args?.path) }} mode="numbers" start={offset >= 1 ? offset : 1} {...outputOptions} /> : null}
      {split.notice ? <div className="pi-io-note" data-kind="read-notice">{split.notice}</div> : null}
    </>;
  } else if (!outputDeferred) {
    if (done && kind === "write") outputNode = <div className="pi-io-note" data-kind="write-result">{output.trim()}</div>;
    else if (done && parsedDiff) outputNode = <DiffBlock diff={parsedDiff} query={{ filename: asText(args?.path) }} active={active} />;
    else if (record && record.outcome !== "unknown") outputNode = null;
    else if (done && kind === "session_list") {
      const sessions = sessionListRows(result);
      if (sessions) outputNode = <SessionListResult rows={sessions} />;
    }
  }
  const meta = kind === "bash" ? bashMeta(args) : "";
  const label = toolState === "error" ? "错误输出" : done && parsedDiff ? "变更" : "输出";
  return (
    <div className="pi-io" data-kind={kind}>
      {input ? <ToolSection part="input" label={record ? "问答" : "输入"} detail={syntax ? <span data-kind="kernel-language" data-language={language}>
        {[language === "bun" ? "Bun" : "Python", mode].filter(Boolean).join(" · ")}
      </span> : null}>
        {input}
        {meta ? <div className="pi-io-note" data-kind="meta" data-timeout-seconds={Number(args?.timeout)}>{meta}</div> : null}
      </ToolSection> : null}
      {outputNode || imageCount ? <ToolSection part="output" label={label} error={toolState === "error"} detail={imageCount ?
        <span data-kind={kernel ? "kernel-images" : "tool-images"} data-count={imageCount}>{imageCount} 张图片</span> : null}>
        {outputNode}
        {showResultImages ? <ResultImages toolCallId={toolCallId} result={result} /> : null}
      </ToolSection> : null}
      {nestedNode}
    </div>
  );
}

type ToolSectionProps = { part: "input" | "output"; label: string; detail?: ReactNode; error?: boolean; children: ReactNode };

function ToolSection({ part, label, detail, error, children }: ToolSectionProps) {
  const context = useContext(PresentationContext);
  return <details className="pi-io-section" data-section={part} data-error={error || undefined} open>
    <Flex component="summary" align="center" gap={6} px={10} py={6} fz="xs" onClick={(event: MouseEvent<HTMLElement>) => context?.preserveDisclosure(event.currentTarget)}>
      <IconChevronRight size={13} aria-hidden="true" />
      <strong>{label}</strong>
      {detail}
    </Flex>
    {children}
  </details>;
}
