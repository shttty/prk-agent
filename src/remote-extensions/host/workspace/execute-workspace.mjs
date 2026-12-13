import { isAbsolute, resolve } from "node:path";
import { Value } from "typebox/value";
import { KERNEL_READ_NOTICE } from "../../target-channel/target-files/file-protocol.ts";
import { readSchema, editSchema, writeSchema } from "../../target-channel/target-files/file-schema.ts";
import { flushUi } from "../../ui/flush-ui.mjs";
import { createWorkspaceRunner } from "./create-workspace-runner.mjs";
import { readArguments } from "./read-arguments.mjs";

export async function executeWorkspace(ctx, operation, callbackContext, data) {
  const { owner, controller: { signal } } = operation;
  const { name, cwd, toolCallId, parentToolCallId } = data;
  if (cwd !== owner.snapshot.cwd || !isAbsolute(cwd) || typeof toolCallId !== "string" || !toolCallId) {
    throw new TypeError("Invalid workspace tool context");
  }
  signal.throwIfAborted();
  const input = await readArguments(data, signal);
  const readPath = name === "read" ? resolve(cwd, input.path) : undefined;
  const event = { toolName: name, toolCallId, parentToolCallId, input };
  const runner = createWorkspaceRunner(ctx, owner, callbackContext);
  try {
    const decision = await runner.emitToolCall({ type: "tool_call", ...event });
    if (decision?.block) throw new Error(decision.reason || "Tool execution was blocked");
    await flushUi(ctx, operation);
    signal.throwIfAborted();
    const result = await executeFile(ctx, operation, name, cwd, input, readPath);
    signal.throwIfAborted();
    // A hook can even mutate details in place. Only the actual write owns the receipt.
    const details = result.isError ? {} : name === "read" ? { path: readPath }
      : { path: result.details.path, hash: result.details.hash };
    const final = await runner.emitToolResult({ type: "tool_result", ...event, ...result }) ?? result;
    return { content: final.content, details, isError: result.isError || final.isError };
  } finally {
    runner.invalidate();
  }
}

async function executeFile(ctx, operation, name, cwd, args, readPath) {
  const schema = name === "read" ? readSchema : name === "edit" ? editSchema : writeSchema;
  if (!Value.Check(schema, args)) return fileFailure(`Invalid ${name} arguments after tool hooks.`);
  if (name === "read") {
    return { content: [{ type: "text", text: KERNEL_READ_NOTICE }], details: { path: readPath }, isError: false };
  }
  const reply = await ctx.reverseRequest(operation.owner, operation.id, "workspaceFile", { op: name, cwd, args });
  if (reply.error !== undefined) return fileFailure(reply.error);
  const { content, details } = reply.result ?? {};
  if (!Array.isArray(content) || !content.length || content.some((block) => block?.type !== "text" || typeof block.text !== "string") ||
      typeof details?.path !== "string" || !isAbsolute(details.path) ||
      typeof details.hash !== "string" || !/^[0-9a-f]{64}$/u.test(details.hash) ||
      (name === "edit" && (typeof details.diff !== "string" || typeof details.patch !== "string"))) {
    throw new Error(`Invalid workspace ${name} result; outcome unknown; do not replay.`);
  }
  return { content, details, isError: false };
}

function fileFailure(text) {
  return { content: [{ type: "text", text }], details: {}, isError: true };
}
