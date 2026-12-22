import { useTranslation } from "react-i18next";
import "./tool-body.css";
import { TOOL_RESULT_ROWS } from "../tool-call-constants.ts";
import { firstLine } from "../../../tool-text/first-line.ts";
import { toolInputText } from "../../../../../shared/tool-input-text.ts";
import { useContext } from "react";
import { ToolSectionContent } from "./ToolSectionContent.tsx";
import { StructuredResult } from "./StructuredResult.tsx";
import { PresentationContext } from "../../presentation-context.ts";
import { isPayload } from "../../../payload/is-payload.ts";
import { toolFailureReason } from "../tool-failure-reason.ts";
import { FoldMore } from "../../../code/FoldMore.tsx";
import { KernelCellBody } from "../kernel-cell/KernelCellBody.tsx";
import { KernelResults } from "../kernel-cell/KernelResults.tsx";
import type { KernelCellView } from "../kernel-cell/kernel-cell-presentation.ts";
import { ExtensionNode } from "../../../extension-ui/ExtensionNode.tsx";
import { CodeBlock } from "../../../code/CodeBlock.tsx";
import { DiffBlock } from "../../../code/DiffBlock.tsx";
import { nestedSummary } from "../../../tool-text/nested-summary.ts";
import { askRecord } from "../../../tool-text/ask-record.ts";
import { splitRows } from "../../../tool-text/split-rows.ts";
import { bashMeta } from "../../../tool-text/bash-meta.ts";
import { asText } from "../../../tool-text/as-text.ts";
import { NestedCalls } from "./NestedCalls.tsx";
import { AskRecord } from "./AskRecord.tsx";
import { sessionListRows } from "../../../tool-text/session-list-rows.ts";
import { SessionListResult } from "./SessionListResult.tsx";
import { ResultImages } from "./ResultImages.tsx";
import type { ReactNode } from "react";
import type { Payload } from "../../../payload/is-payload.ts";
import type { ToolCallPart } from "../../../conversation/conversation-types.ts";
import type { ExtensionToolRender } from "../../../../workbench/store/extension-ui/extension-render-types.ts";
import type { parseDiff } from "../../../tool-text/parse-diff.ts";


type ToolBodyProps = {
  kind: string; toolCallId: string; showResultImages: boolean; args: Payload | null; code: string; output: string; outputText: string;
  result: Payload | undefined; toolState: string; parsedDiff: ReturnType<typeof parseDiff>; extensionTool: ExtensionToolRender | undefined;
  headerOnlyCall: boolean; active: boolean; contentMetadata: ToolCallPart["metadata"] | undefined; loadContent: () => Promise<unknown>;
  kernelCell: KernelCellView | null;
};


/**
 * `args` is the parsed JSON arguments (null while unreadable), `code` their text, `output` the result text.
 * `outputText` is what the ordinary view shows; copy and raw view use `output` (or the original deferred preview).
 * `active` is the row's open state: syntax highlighting waits for it.
 */
export function ToolBody({ kind, toolCallId, showResultImages, args, code, output, outputText, result, toolState, parsedDiff, extensionTool, headerOnlyCall, active, contentMetadata, loadContent, kernelCell }: ToolBodyProps) {
  const { t } = useTranslation();
  const context = useContext(PresentationContext);
  const inputDeferred = contentMetadata?.inputLoaded ? undefined : contentMetadata?.inputPreview;
  const outputDeferred = contentMetadata?.outputLoaded ? undefined : contentMetadata?.outputPreview;
  const inputOptions = { active, deferred: inputDeferred, loadContent };
  const outputOptions = { active, deferred: outputDeferred, loadContent };
  const nested = nestedSummary(result);
  const record = kind === "ask" ? askRecord(args, result) : null;
  const nestedNode = nested.length ? <NestedCalls calls={nested} /> : null;
  const genericInput = <CodeBlock code={(kind === "read" && args ? JSON.stringify(args) : code) || t("toolCalls.body.noInput")} query={args ? { name: "json" } : undefined} {...inputOptions} />;
  const cleaned = Boolean(output && output !== outputText);
  const details = isPayload(result?.details) ? result.details : undefined;
  const kernel = kind === "kernel_code";
  const shapes = kernel && toolState === "done" && (!details?.kernelFooter || cleaned) ? details?.kernelResults : undefined;
  const plainOutput = <CodeBlock output code={outputText} error={toolState === "error"}
    query={kind === "kernel_code" || kind === "bash" ? { name: "log" } : null}
    renderOutput={shapes && active ? rows => <KernelResults text={outputText} shapes={shapes} plain={rows} /> : undefined}
    limit={toolState === "error" && cleaned ? 1 : kernel || kind === "bash" ? TOOL_RESULT_ROWS : undefined} {...outputOptions} />;

  if (!inputDeferred && !outputDeferred && (extensionTool?.call || extensionTool?.result)) {
    return <>
      {extensionTool.call ? (headerOnlyCall ? null : <ExtensionNode node={extensionTool.call} />) : genericInput}
      {extensionTool.result ? <ExtensionNode node={extensionTool.result} /> : plainOutput}
      {nestedNode}
    </>;
  }

  const done = toolState === "done";
  // Before the first cell event only a live kernel call is known to target Python. Historical calls may be Bun.
  const language = kernelCell?.language ?? (kernel ? asText(details?.language) || (toolState === "running" ? "python" : "") : "");
  const syntax = language === "bun" ? "typescript" : language === "python" ? "python" : undefined;
  const inputText = args && (kind === "bash" || kind === "write") ? toolInputText(kind, args) ?? code : code;
  const input: ReactNode = kernel ? <CodeBlock code={code} query={syntax ? { name: syntax } : undefined} mode="numbers" {...inputOptions} />
    : kind === "session_list" || (done && parsedDiff) ? null
    : record ? <AskRecord record={record} />
    : kind === "bash" ? <CodeBlock code={inputText} query={{ name: "shell" }} mode="prompt" {...inputOptions} />
    : kind === "write" ? <CodeBlock code={inputText} query={{ filename: asText(args?.path) }} mode="numbers" {...inputOptions} />
    : genericInput;

  const imageCount = kernelCell?.imageCount ?? contentMetadata?.outputPreview?.imageCount ?? 0;
  const running = toolState === "running";
  const error = toolState === "error";
  const reason = error && !kernelCell ? toolFailureReason(result) : "";
  let outputNode: ReactNode = plainOutput;
  let formatted = cleaned || Boolean(shapes);
  let count: number | undefined;
  if (kernelCell) {
    outputNode = <KernelCellBody key={`${context?.streamId}:${kernelCell.kernelId}:${kernelCell.cellId}:${toolCallId}`} cell={kernelCell} active={active} />;
  } else if (imageCount && !output) {
    outputNode = outputDeferred && context?.showImages !== false
      ? <FoldMore key={outputDeferred.version} bytes={outputDeferred.bytes} label={t("toolCalls.body.load")} rest={loadContent} /> : null;
  } else if (done && kind === "read" && output) {
    const offset = Math.floor(Number(args?.offset));
    const truncation = isPayload(details?.truncation) ? details.truncation : undefined;
    const content = truncation?.content;
    const split = !outputDeferred && truncation?.truncated === true && typeof content === "string" && output.startsWith(content);
    const body = split ? content : output;
    outputNode = <>
      {body ? <CodeBlock output code={body} limit={TOOL_RESULT_ROWS} query={{ filename: asText(args?.path) }} mode="numbers" start={offset >= 1 ? offset : 1} {...outputOptions} /> : null}
      {split ? <div className="pi-io-note" data-kind="read-notice">{output.slice(body.length)}</div> : null}
    </>;
  } else if (!outputDeferred) {
    if (done && kind === "write") outputNode = <div className="pi-io-note" data-kind="write-result">{output}</div>;
    else if (done && parsedDiff) {
      outputNode = <DiffBlock diff={parsedDiff} query={{ filename: asText(args?.path) }} active={active} />;
      formatted = true;
    } else if (record && record.outcome !== "unknown") outputNode = null;
    else if (done && kind === "session_list") {
      const sessions = sessionListRows(result);
      if (sessions) {
        outputNode = <SessionListResult rows={sessions} />;
        formatted = true;
      }
    } else if (done && kind === "generic" && active) {
      // Pi history keeps details but not structuredContent. Only use details when they encode the entire output.
      const data = result?.structuredContent === undefined ? result?.details : result.structuredContent;
      if ((isPayload(data) || Array.isArray(data)) && (result?.structuredContent !== undefined || JSON.stringify(data) === output)) {
        outputNode = <StructuredResult value={data} />;
        count = Array.isArray(data) ? data.length : undefined;
        formatted = true;
      }
    }
  }
  const meta = kind === "bash" ? bashMeta(args) : "";
  const label = error ? t("toolCalls.body.error") : running ? t("toolCalls.body.log") : done && parsedDiff ? t("toolCalls.body.changes") : t("toolCalls.body.result");
  const inputSection = <ToolSectionContent fixed={kernel} label={record ? t("toolCalls.body.ask") : kernel ? t("toolCalls.body.code") : t("toolCalls.body.input")}
    text={record && !outputNode ? output : inputText} formatted={Boolean(record && !outputNode)} preview={Boolean(inputDeferred)}
    detail={kernel ? <span data-kind="kernel-language" data-language={language || undefined}>
      {[syntax ? language === "bun" ? "Bun" : "Python" : "", t("toolCalls.body.lines", { count: inputDeferred ? inputDeferred.lines - Number(code.endsWith("\n")) : splitRows(code).rows.length })].filter(Boolean).join(t("toolCalls.body.separator"))}
    </span> : kind === "bash" ? <span className="pi-command-preview">{firstLine(inputText)}</span> : null}>
    {input}
    {meta ? <div className="pi-io-note" data-kind="meta" data-timeout-seconds={Number(args?.timeout)}>{meta}</div> : null}
  </ToolSectionContent>;
  return (
    <div className="pi-io" data-kind={kind}>
      {input && kernel ? <div className="pi-io-section" data-section="input" data-fixed>{inputSection}</div>
        : input ? <details className="pi-io-section" data-section="input" open={kind !== "bash"}>{inputSection}</details> : null}
      {outputNode || imageCount ? <details className="pi-io-section" data-section="output" data-error={error || undefined} open>
        {kernelCell ? outputNode : <ToolSectionContent label={label} text={outputDeferred?.preview ?? output} preview={Boolean(outputDeferred) || running} formatted={formatted}
          detail={imageCount ? <span data-kind={kernel ? "kernel-images" : "tool-images"} data-count={imageCount}>{t("toolCalls.body.images", { count: imageCount })}</span>
            : count !== undefined ? t("toolCalls.body.items", { count }) : null}>
          {reason ? <div className="pi-io-reason">{reason}</div> : null}
          {outputNode}
        </ToolSectionContent>}
        {showResultImages ? <ResultImages toolCallId={toolCallId} result={result} /> : null}
      </details> : null}
      {nestedNode}
    </div>
  );
}
