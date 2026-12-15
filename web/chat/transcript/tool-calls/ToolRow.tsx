import { useTranslation } from "react-i18next";
import "./tool-calls.css";
import { kernelDisplayText } from "../../../../shared/kernel-output.ts";
import { useContext } from "react";
import { useMemo } from "react";
import { Flex, Stack, Text, VisuallyHidden } from "@mantine/core";
import { toolState as resolveToolState } from "./tool-state.ts";
import { toolObservation } from "./tool-observation.ts";
import InlineAlert from "../../../design-system/inline-alert/InlineAlert.tsx";
import { IconChevronRight } from "@tabler/icons-react";
import { safeText } from "../../../workbench/payloads/safe-text.js";
import { printable } from "../../../workbench/payloads/printable.js";
import { ExtensionNode } from "../../extension-ui/ExtensionNode.tsx";
import { stripAnsi } from "../../ansi/strip-ansi.ts";
import { ToolBody } from "./body/ToolBody.tsx";
import { CodeBlock } from "../../code/CodeBlock.tsx";
import { parseToolArgs } from "../../tool-text/parse-tool-args.ts";
import { toolKind } from "../../tool-text/tool-kind.ts";
import { parseDiff } from "../../tool-text/parse-diff.ts";
import { toolHeadline } from "../../tool-text/tool-headline.ts";
import { PresentationContext } from "../presentation-context.ts";
import { FILE_TOOLS } from "../../tool-text/tool-text-constants.ts";
import { presentationKey } from "../presentation/presentation-key.ts";
import { readDisclosure } from "../presentation/read-disclosure.ts";
import { useProcessDisclosure } from "../presentation/use-process-disclosure.ts";
import { toolDurationMs } from "./tool-duration-ms.ts";
import { toolDuration } from "./tool-duration.ts";
import { formatElapsed } from "./format-elapsed.ts";
import { useTicker } from "./use-ticker.ts";
import { TOOL_STATE_ICONS } from "./tool-call-constants.ts";
import { toolTitle } from "./tool-title.ts";
import { peerSendSummary } from "./peer-send-summary.ts";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import type { ToolRowProps } from "./tool-row-types.ts";
import { isPayload } from "../../payload/is-payload.ts";
import { contentText } from "../../../workbench/payloads/content-text.ts";
export function ToolRow(props: ToolRowProps) {
  const { t } = useTranslation();
  const { toolCallId, toolName, argsText, result, artifact, metadata, timing, kernelCell } = props;
  const title = props.title || kernelCell?.taskName;
  const context = useContext(PresentationContext);
  const resultBody = isPayload(result?.result) ? result.result : result;
  const details = isPayload(resultBody?.details) ? resultBody.details : undefined;
  const toolState = resolveToolState(props, kernelCell);
  const key = context ? presentationKey(context.sessionId, toolCallId) : toolCallId;
  const deferred = Boolean((metadata?.inputPreview && !metadata.inputLoaded) || (metadata?.outputPreview && !metadata.outputLoaded));
  const loadContent = async () => { if (context) return context.actions.loadToolContent(toolCallId, metadata); throw new Error(t("toolCalls.row.unavailable")); };
  const open = readDisclosure(context?.openedTools, key, { fallbackId: toolCallId, defaultOpen: context?.expandTools });
  const partialOutput = safeText(artifact?.output);
  const output = result === undefined ? partialOutput : resultBody?.content !== undefined || metadata.outputPreview?.imageCount
    ? contentText(resultBody) : printable(resultBody);
  const display = toolName === "kernel_code" && metadata.outputPreview && !metadata.outputLoaded
    ? output : kernelDisplayText(output, details?.kernelFooter, "rawBody");
  const running = toolState === "running";
  const unknown = toolState === "unknown";
  const toolReturned = result !== undefined || artifact?.running === false;
  const runningLabel = kernelCell?.stopping ? "toolCalls.row.stopping" : kernelCell?.freezing ? "toolCalls.row.finishing" : kernelCell?.waitingForAsk ? "toolCalls.row.asking"
    : kernelCell && toolReturned ? "toolCalls.row.background" : "toolCalls.row.running";
  const label = t(({ interrupted: "toolCalls.row.interrupted", unknown: "toolCalls.row.unknown", error: "toolCalls.row.failed", running: runningLabel, pending: "toolCalls.row.pending", done: "toolCalls.row.done" } as const)[toolState]);
  const observation = toolObservation(toolState, toolName, resultBody, partialOutput, kernelCell, display);
  const StateIcon = TOOL_STATE_ICONS[toolState];
  const startedAt = Number(kernelCell?.startedAt ?? timing?.startedAt);
  const now = useTicker(running && Number.isFinite(startedAt));
  const durationMs = kernelCell ? kernelCell.hasTiming ? kernelCell.elapsedMs : null : toolState === "pending" ? null : toolDurationMs(timing);
  const elapsedMs = kernelCell ? running && Number.isFinite(startedAt) ? Math.max(kernelCell.elapsedMs, now - startedAt) : durationMs : null;
  const code = safeText(argsText);
  const previewingInput = metadata.inputPreview && !metadata.inputLoaded;
  const toolArgs = useMemo(() => toolName === "kernel_code" || previewingInput ? null : parseToolArgs(code), [toolName, previewingInput, code]);
  const kind = previewingInput && (toolName === "write" || toolName === "bash") ? toolName : toolKind(toolName, toolArgs, code);
  // Built-in tools with a structured body ignore the host's renderer nodes: Pi's own renderers draw them as terminal text (ANSI, empty success results).
  const builtin = kind !== "generic";
  // Plugin renderings are keyed by the executing call's own id: the nested call's for a row reached through tool_call.
  const renderId = metadata?.renderId || toolCallId;
  const extensionTool = useWorkbench((state) => builtin || deferred ? undefined : state.session.extensionUiRender?.tools?.[renderId]);
  const rendererErrors = useWorkbench((state) => builtin ? undefined : state.session.extensionUiRender?.toolErrors?.[renderId]);
  const rendererError = [...new Set([rendererErrors?.call, rendererErrors?.result].filter((value) => typeof value === "string" && value))].map(stripAnsi).join(t("toolCalls.row.errorSeparator"));
  const diff = kind === "edit" ? details?.diff : undefined;
  const parsedDiff = useMemo(() => (typeof diff === "string" ? parseDiff(diff) : null), [diff]);
  // Only session_send rows name a session; others do not subscribe to the session list.
  const sessions = useWorkbench((state) => (toolName === "session_send" ? state.sessions : null));
  // The call title heads the row; only a file path stays beside it, since the body does not repeat it.
  const summaryLine = title ? (FILE_TOOLS.has(kind) ? toolHeadline(kind, toolArgs, code) : "") : peerSendSummary(toolName, code, sessions) ?? toolHeadline(kind, toolArgs, code);
  // A default-shell plugin renderCall is the collapsed header (like Pi's own tool row) unless a call title heads the row; a renderer error falls back to name + args.
  const headerCall = !title && extensionTool?.shell === "default" && extensionTool.call && !rendererError ? extensionTool.call : null;
  // Only the first line fits the header; anything beyond it (or a non-text node) is shown in full at the top of the body.
  const callOverflows = headerCall && !(headerCall.kind === "text" && (headerCall.lines || []).filter((line) => stripAnsi(line).trim()).length <= 1);

  const disclosure = useProcessDisclosure(key, open);

  const outputText = display ?? (output || (running ? t("toolCalls.row.waiting") : unknown ? t("toolCalls.row.uncertain") : t("toolCalls.row.empty")));
  if (extensionTool?.shell === "self") return <div data-tool-key={key} data-tool-name={toolName} data-via={metadata?.via} data-extension-shell="self" data-state={toolState}>
    {rendererError ? <InlineAlert data-extension-renderer-error={renderId}>{rendererError}</InlineAlert> : null}
    {extensionTool.call ? <ExtensionNode node={extensionTool.call} /> : <CodeBlock code={code || t("toolCalls.row.noInput")} />}
    {extensionTool.result ? <ExtensionNode node={extensionTool.result} /> : <CodeBlock output code={outputText} />}
  </div>;

  return (
    <details
      className={`pi-tool tool-call${toolState === "error" ? " is-error" : ""}${running ? " is-running" : ""}`}
      {...disclosure.details}
      data-tool-key={key}
      data-tool-name={toolName}
      data-via={metadata?.via}
      data-extension-shell={extensionTool?.shell || undefined}
      data-state={toolState}
      data-content-state={deferred ? "preview" : metadata?.inputPreview || metadata?.outputPreview ? "loaded" : "inline"}
      {...(kernelCell ? { id: `kernel-cell-${kernelCell.cellId}`, "data-kind": "kernel-cell", "data-session-id": kernelCell.sessionId,
        "data-kernel-id": kernelCell.kernelId, "data-cell-id": kernelCell.cellId, "data-tool-call-id": kernelCell.toolCallId,
        "data-status": kernelCell.status, "data-tool-returned": String(toolReturned), "data-waiting-ask": String(kernelCell.waitingForAsk),
        "data-truncated": String(kernelCell.truncated), "data-elapsed-ms": elapsedMs, "data-checkpoint-step": kernelCell.checkpoint?.step,
        "data-delivery": kernelCell.delivery, "data-language": kernelCell.language, "data-mode": kernelCell.mode,
        "data-live-status": running ? kernelCell.stopping ? "stopping" : kernelCell.freezing ? "freezing" : "running" : undefined } : {})}
    >
      <summary onClick={disclosure.toggle}>
        <span className="pi-tool-state" aria-hidden="true"><StateIcon size={14} stroke={2} /></span>
        <Flex component="span" direction="column" miw={0} flex={1} gap={2}>
          <span className="pi-tool-title">{headerCall
            ? <><VisuallyHidden className="tool-name">{toolTitle(toolName)}</VisuallyHidden><span className="pi-tool-call"><ExtensionNode node={headerCall} /></span></>
            : <>{toolName === "kernel_code" && title ? <VisuallyHidden className="tool-name">{toolTitle(toolName)}</VisuallyHidden>
              : <strong className="tool-name">{toolTitle(toolName)}</strong>}
              {title ? <span className="pi-tool-call-title" title={title}>{title}</span> : null}
              {summaryLine ? <code className="pi-tool-args">{summaryLine}</code> : null}
              {parsedDiff ? <span className="pi-tool-diffstat" data-add={parsedDiff.add} data-del={parsedDiff.del}>(<span className="is-add">+{parsedDiff.add}</span> <span className="is-del">-{parsedDiff.del}</span>)</span> : null}</>}</span>
          {observation ? <Text component="span" size="xs" className="pi-tool-observation" truncate title={observation}>{observation}</Text> : null}
        </Flex>
        {metadata?.via ? <span className="pi-tool-via" data-via={metadata.via} title={t("toolCalls.row.via", { via: metadata.via })}>{metadata.via}</span> : null}
        {running && kernelCell?.mode ? <span className="pi-tool-via" data-kind="kernel-mode">{kernelCell.mode}</span> : null}
        {rendererError ? <InlineAlert py={2} data-extension-renderer-error={renderId}>{rendererError}</InlineAlert> : null}
        <span className="tool-status" data-state={toolState}>{label}</span>
        {running ? (Number.isFinite(startedAt) ? <span className="tool-elapsed" title={t("toolCalls.row.elapsed")}>{formatElapsed(elapsedMs ?? now - startedAt)}</span> : null)
          : <span className="tool-duration" data-duration-state={durationMs === null ? "unavailable" : "available"} {...(durationMs === null ? {} : { "data-duration-ms": String(durationMs) })}>{durationMs === null ? <VisuallyHidden>{toolDuration(null)}</VisuallyHidden> : toolDuration(durationMs)}</span>}
        <IconChevronRight className="pi-tool-caret" size={16} stroke={2.2} aria-hidden="true" />
      </summary>
      <Stack gap="xs" className="pi-tool-body">
        <ToolBody
          kernelCell={kernelCell ?? null}
          kind={kind}
          toolCallId={toolCallId}
          showResultImages={toolName !== "kernel_code"}
          args={toolArgs}
          code={code}
          output={output}
          outputText={outputText}
          result={resultBody}
          toolState={toolState}
          parsedDiff={parsedDiff}
          extensionTool={extensionTool}
          headerOnlyCall={Boolean(headerCall && !callOverflows)}
          active={disclosure.active}
          contentMetadata={metadata}
          loadContent={loadContent}
        />
      </Stack>
    </details>
  );
}
