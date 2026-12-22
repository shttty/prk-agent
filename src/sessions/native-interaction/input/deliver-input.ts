import type { SubmitMessageRequest } from "../../host/host-types.ts";
import { object } from "../../../gateway/wire/is-record.ts";
import { WireError } from "../../../gateway/wire/create-error.ts";
import type { ExtendedSendRequest, SendMode } from "../../../gateway/wire/wire-types.ts";
import type { NativeContext, NativeInputAdmission, NativeTarget } from "../native-types.ts";
import { staticCommands } from "../catalog/command-metadata.ts";
import { catalog } from "../catalog/get-catalog.ts";
import { action } from "../dispatch/dispatch-action.ts";
import { actionFailure } from "../dispatch/action-failure.ts";
import { operationKey } from "../dispatch/identify-request.ts";
import { parseSlash } from "./parse-slash.ts";
import { actionArguments } from "./parse-command-arguments.ts";
import { prepareInput } from "./prepare-input.ts";
import { findCommand } from "../catalog/find-command.ts";

export async function send(ctx: NativeContext, target: NativeTarget, request: ExtendedSendRequest, admit?: NativeInputAdmission, onQueued?: SubmitMessageRequest["onQueued"]): Promise<unknown> {
  const { sessionOptions, limits, referencesOptions, activeRequests } = ctx;
  if (request.sessionId !== target.sessionId) throw new WireError("INVALID_REQUEST", "Send routing identity does not match the selected Gateway session.", { reason: "routing-mismatch" });
  const mode: SendMode = request.mode ?? sessionOptions.defaultSendMode;
  const parsed = mode === "auto" ? parseSlash(request.message) : { kind: "text" as const };
  const hasStructuredInput = (request.references?.length ?? 0) > 0;
  if (parsed.kind !== "text" && request.references?.some((ref) => ref.type === "session" || ref.type === "message" || ref.type === "browser-upload")) {
    return { accepted: false, requestId: request.requestId, error: "Attachments and message or session references require plain text, not commands.", executed: false, code: "command-with-references" };
  }
  if (mode === "auto" && parsed.kind !== "text" && parsed.name === "new" && request.source === "web") {
    return { accepted: false, requestId: request.requestId, error: "Web does not execute /new; create a session or send it as plain text.", executed: false, code: "web-new-unsupported", ...(hasStructuredInput ? {} : { plainSendAvailable: true }) };
  }

  const submit = async (current: NativeTarget, extensionCommand: boolean): Promise<unknown> => {
    const host = current.host;
    if (!host) throw new WireError("NOT_FOUND", "Session has read-only history but no active runtime; explicit execution recovery is required.", { reason: "no-active-runtime" });
    const requestKey = operationKey(current, request.requestId);
    if (activeRequests.has(requestKey)) return { accepted: false, requestId: request.requestId, error: "This send request is already active; input was not replayed.", active: true, code: "request-active" };
    activeRequests.add(requestKey);
    try {
      if (current.readOnly) {
        activeRequests.delete(requestKey);
        return { accepted: false, requestId: request.requestId, error: "Session is closed or read-only; input was not replayed.", code: "session-closed" };
      }
      // Pi's command parser requires an ASCII space, while Gateway slash admission accepts whitespace.
      const input = extensionCommand ? { ...request, message: request.message.trimStart().replace(/^(\/\S+)\s/u, "$1 ") } : request;
      const prepared = await prepareInput(current, input, limits, referencesOptions);
      const expandPromptTemplates = extensionCommand ? true : mode === "plain" ? false : undefined;
      const submission = await host.submit({ requestId: request.requestId, message: prepared.message, userInput: !extensionCommand, ...(onQueued && { onQueued }),
        ...(expandPromptTemplates === undefined ? {} : { expandPromptTemplates }),
        ...(request.queue === undefined ? {} : { queue: request.queue }) });
      if (submission.accepted) {
        void submission.completion.then(() => activeRequests.delete(requestKey), () => activeRequests.delete(requestKey));
      } else {
        activeRequests.delete(requestKey);
      }
      return submission;
    } catch (error) {
      activeRequests.delete(requestKey);
      throw error;
    }
  };

  const deliver = async (current: NativeTarget, admitSdk?: NativeInputAdmission): Promise<unknown> => {
    let extensionCommand = false;
    if (mode === "auto" && parsed.kind !== "text") {
      const commands = catalog(ctx, current).commands;
      const command = parsed.name === undefined ? undefined : commands.findLast((entry) => entry.name === parsed.name);
      if (parsed.kind === "unknown" || !parsed.name || !command) {
        const error = hasStructuredInput ? "Control input with references was rejected without reading or execution." : `Unknown control input ${JSON.stringify(request.message)} was not executed; choose plain send to send it as ordinary text.`;
        return { accepted: false, requestId: request.requestId, error, executed: false, ...(hasStructuredInput ? { code: "command-with-references" } : { code: "unknown-command", params: { command: parsed.name ?? "" }, plainSendAvailable: true }) };
      }
      const isStaticCommand = staticCommands.some((entry) => entry.name === command.name) && !current.session?.extensionRunner.getCommand(command.name);
      if (isStaticCommand && hasStructuredInput) return { accepted: false, requestId: request.requestId, error: "Control input cannot include references; nothing was read or executed.", code: "command-with-references" };
      if (isStaticCommand) {
        const nativeRequest = { sessionId: current.sessionId, requestId: request.requestId, action: parsed.name, args: actionArguments(parsed.name, parsed.args) };
        // Only this resolved builtin turns external message text into a session label.
        if (parsed.name === "name" && (!parsed.args || parsed.args.length > limits.labelChars || /\p{Cc}/u.test(parsed.args))) {
          return actionFailure(nativeRequest, new WireError("INVALID_REQUEST", `Session name must be 1–${limits.labelChars} characters without control characters.`, { reason: "session-name-invalid", max: limits.labelChars }));
        }
        const native = await (ctx.options.dispatchAction ? ctx.options.dispatchAction(nativeRequest) : action(ctx, current, nativeRequest, true));
        if (native.action === "compact" && native.status === "running" && object(native.data) && typeof native.data.operationId === "string") {
          return { accepted: true, requestId: native.requestId, operationId: native.data.operationId, sessionId: current.sessionId };
        }
        return native;
      }
      if (!command.availability.enabled) return { accepted: false, requestId: request.requestId, error: `/${command.name} is unavailable.`, executed: false, code: command.availability.code, params: command.availability.params };
      extensionCommand = command.source === "extension";
    }
    return admitSdk ? admitSdk((target) => submit(target, extensionCommand)) : submit(current, extensionCommand);
  };

  // Known builtins use native action admission, which wakes only commands that need an active runtime.
  if (mode === "auto" && parsed.kind !== "text") {
    const command = parsed.name ? findCommand(target, parsed.name) : undefined;
    if (parsed.name === "new" || command?.source === "builtin") return deliver(target, admit);
  }
  return admit ? admit((current) => deliver(current)) : deliver(target);
}
