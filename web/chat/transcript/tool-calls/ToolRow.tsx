import { useTranslation } from "react-i18next";
import "./tool-calls.css";
import { kernelDisplayText } from "../../../../shared/kernel-output.ts";
import { useContext, useMemo, useState } from "react";
import { KernelImageGallery } from "./kernel-cell/KernelImageGallery.tsx";
import { Flex, Stack, Text, VisuallyHidden } from "@mantine/core";
import { toolState as resolveToolState } from "./tool-state.ts";
import { toolObservation } from "./tool-observation.ts";
import InlineAlert from "../../../design-system/inline-alert/InlineAlert.tsx";
import { IconChevronRight, IconTool } from "@tabler/icons-react";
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
import { TOOL_ACTION_ICONS, TOOL_STATE_ICONS } from "./tool-call-constants.ts";
import { toolTitle } from "./tool-title.ts";
import { peerSendSummary } from "./peer-send-summary.ts";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import type { ToolRowProps } from "./tool-row-types.ts";
import { isPayload } from "../../payload/is-payload.ts";
import { contentText } from "../../../workbench/payloads/content-text.ts";
export function ToolRow(props: ToolRowProps) {
  const { t } = useTranslation();
  const { activity, toolCallId, toolName, argsText, result, artifact, metadata, timing, kernelCell } = props;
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
  const ActionIcon = TOOL_ACTION_ICONS.get(toolName) ?? IconTool;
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

  const [expanded, setExpanded] = useState(false);
  const disclosure = useProcessDisclosure(key, !activity && open);
  const active = activity ? expanded : disclosure.active;
  const identity = activity ? { "data-activity-tool": toolCallId } : { "data-tool-key": key };

  const problem = rendererError || (!running && toolState !== "done" ? observation : "");
  const outputText = display ?? (output || (running ? t("toolCalls.row.waiting") : unknown ? t("toolCalls.row.uncertain") : t("toolCalls.row.empty")));
  if (extensionTool?.shell === "self") return <div {...identity} data-tool-name={toolName} data-via={metadata?.via} data-extension-shell="self" data-state={toolState}>
    {rendererError ? <InlineAlert data-extension-renderer-error={renderId}>{rendererError}</InlineAlert> : null}
    {extensionTool.call ? <ExtensionNode node={extensionTool.call} /> : <CodeBlock code={code || t("toolCalls.row.noInput")} />}
    {extensionTool.result ? <ExtensionNode node={extensionTool.result} /> : <CodeBlock output code={outputText} />}
  </div>;

  return (
    <details
      className={`pi-tool tool-call${activity ? " pi-activity-item" : ""}${toolState === "error" ? " is-error" : ""}${running ? " is-running" : ""}`}
      {...(activity ? { open: expanded } : disclosure.details)}
      {...identity}
      data-tool-name={toolName}
      data-via={metadata?.via}
      data-extension-shell={extensionTool?.shell || undefined}
      data-state={toolState}
      data-content-state={deferred ? "preview" : metadata?.inputPreview || metadata?.outputPreview ? "loaded" : "inline"}
      {...(kernelCell ? { id: activity ? undefined : `kernel-cell-${kernelCell.cellId}`, "data-kind": "kernel-cell", "data-session-id": kernelCell.sessionId,
        "data-kernel-id": kernelCell.kernelId, "data-cell-id": kernelCell.cellId, "data-tool-call-id": kernelCell.toolCallId,
        "data-status": kernelCell.status, "data-tool-returned": String(toolReturned), "data-waiting-ask": String(kernelCell.waitingForAsk),
        "data-truncated": String(kernelCell.truncated), "data-elapsed-ms": elapsedMs, "data-checkpoint-step": kernelCell.checkpoint?.step,
        "data-delivery": kernelCell.delivery, "data-language": kernelCell.language, "data-mode": kernelCell.mode,
        "data-live-status": running ? kernelCell.stopping ? "stopping" : kernelCell.freezing ? "freezing" : "running" : undefined } : {})}
    >
      <summary onClick={activity ? event => { event.preventDefault(); setExpanded(!expanded); } : disclosure.toggle}>
        <ActionIcon className="pi-tool-action" size={17} stroke={1.65} aria-hidden="true" />
        <Flex component="span" direction="column" miw={0} flex={1} gap={2}>
          <span className="pi-tool-title">{headerCall
            ? <><VisuallyHidden className="tool-name">{toolTitle(toolName)}</VisuallyHidden><span className="pi-tool-call"><ExtensionNode node={headerCall} /></span></>
            : <>{title ? <VisuallyHidden className="tool-name">{toolTitle(toolName)}</VisuallyHidden>
              : <strong className="tool-name" title={toolTitle(toolName)}>{toolTitle(toolName)}</strong>}
              {title ? <span className="pi-tool-call-title" title={title}>{title}</span> : null}
              {summaryLine ? <code className="pi-tool-args" title={summaryLine}>{summaryLine}</code> : null}
              {parsedDiff ? <span className="pi-tool-diffstat" data-add={parsedDiff.add} data-del={parsedDiff.del}>(<span className="is-add">+{parsedDiff.add}</span> <span className="is-del">-{parsedDiff.del}</span>)</span> : null}</>}</span>
          {problem ? <Text component="span" size="xs" className="pi-tool-observation" truncate title={problem}>{problem}</Text> : null}
        </Flex>
        <Flex component="span" align="center" gap={5} className="pi-tool-timing" title={label}>
          <StateIcon size={13} stroke={1.8} aria-hidden="true" />
          {toolState === "done" && durationMs !== null ? <VisuallyHidden className="tool-status">{label}</VisuallyHidden>
            : <span className="tool-status" data-state={toolState}>{label}</span>}
          {running ? (Number.isFinite(startedAt) ? <span className="tool-elapsed" title={t("toolCalls.row.elapsed")}>{formatElapsed(elapsedMs ?? now - startedAt)}</span> : null)
            : durationMs === null ? <VisuallyHidden className="tool-duration" data-duration-state="unavailable">{toolDuration(null)}</VisuallyHidden>
            : <span className="tool-duration" data-duration-state="available" data-duration-ms={durationMs}>{toolDuration(durationMs)}</span>}
        </Flex>
        <IconChevronRight className="pi-tool-caret" size={13} stroke={1.7} aria-hidden="true" />
      </summary>
      {(!activity || expanded) && <Stack gap={5} className="pi-tool-body">
        {rendererError ? <InlineAlert py={2} data-extension-renderer-error={renderId}>{rendererError}</InlineAlert> : null}
        <Flex gap={6} align="center" wrap="wrap" className="pi-tool-meta">
          {title && toolName !== "kernel_code" && <span>{toolTitle(toolName)}</span>}
          {metadata.via && <span data-via={metadata.via} title={t("toolCalls.row.via", { via: metadata.via })}>{metadata.via}</span>}
          {observation && (toolState === "done" || (running && kernelCell?.progress && kernelCell.output)) ? <span className="pi-tool-observation">{observation}</span> : null}
        </Flex>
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
          active={active}
          contentMetadata={metadata}
          loadContent={loadContent}
        />
        {activity && toolName === "kernel_code" && <KernelImageGallery part={activity} />}
      </Stack>}
    </details>
  );
}
