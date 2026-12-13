import type { ExtensionAPI, ToolDefinition } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { Value } from "typebox/value";
import type { WorkspaceFileName } from "../../../codemode/kernel-protocol/workspace-file.ts";
import type { GenerationContext } from "../generation-types.ts";
import { request } from "../requests/request.ts";
import { snapshot } from "../snapshots/capture-session-snapshot.ts";

const closed = { additionalProperties: false };
const workspaceResult = Type.Object({
  content: Type.Array(Type.Union([
    Type.Object({ type: Type.Literal("text"), text: Type.String(), textSignature: Type.Optional(Type.String()) }, closed),
    Type.Object({ type: Type.Literal("image"), data: Type.String(), mimeType: Type.String() }, closed),
  ])),
  details: Type.Object({ path: Type.Optional(Type.String()), hash: Type.Optional(Type.String()) }, closed),
  isError: Type.Optional(Type.Boolean()),
  re: Type.Optional(Type.Integer()),
}, closed);

export async function executeWorkspaceFile(ctx: GenerationContext, pi: ExtensionAPI, name: WorkspaceFileName,
  ...[toolCallId, , signal, , sdkContext]: Parameters<ToolDefinition["execute"]>) {
  if (ctx.failure) throw ctx.failure;
  if (ctx.closing) throw new Error("Remote extension generation is closing.");
  signal?.throwIfAborted();
  // Gateway tool_call hooks may change the SDK's metadata copy, not the cell's actual request.
  const file = ctx.options.workspaceFile?.(name);
  if (!file) throw new Error(`${name} requires an active kernel file callback.`);
  const payload = { name, args: file.args, cwd: ctx.options.cwd, ...(file.socket === undefined ? {} : { socket: file.socket }) };
  // Loaded project extensions can subscribe after startup, unlike the fixed host package list.
  const useHost = ctx.registration?.handlers.some(({ event }) => event === "tool_call" || event === "tool_result")
    || ctx.registration?.packages.some(({ sourceInfo, error }) => sourceInfo !== undefined && error === undefined);
  const reply = useHost
    ? await request(ctx, "workspace", {
      ...payload, toolCallId, parentToolCallId: file.parentToolCallId, snapshot: snapshot(ctx, pi, sdkContext), aborted: signal?.aborted,
    }, { signal })
    : await ctx.lease.request("files", "workspace", payload);
  if (!Value.Check(workspaceResult, reply)) throw new Error(`Invalid workspace ${name} result.`);
  const { content, details, isError } = reply;
  const { path, hash } = details;
  if (!isError || path !== undefined || hash !== undefined) {
    if (!path?.startsWith("/") || (name !== "read" && !/^[0-9a-f]{64}$/u.test(hash ?? ""))) {
      throw new Error(`Unconfirmed workspace ${name} receipt; do not replay.`);
    }
    // A result hook can mutate details in place. The cell must refresh the path actually written.
    file.receipt = { path, ...(hash === undefined ? {} : { hash }) };
  }
  return { content, details, isError };
}
