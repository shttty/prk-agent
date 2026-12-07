import type { HostContext } from "../../host/host-state.ts";
import type { GatewaySessionHost } from "../../host/host-types.ts";
import { WireError } from "../../wire/create-error.ts";
import { toolContentVersion } from "../../tool-content/hash-content.ts";
import { findToolContent } from "./find-tool-content.ts";

export function toolContent(ctx: HostContext, sessionId: Parameters<GatewaySessionHost["toolContent"]>[0], toolCallId: Parameters<GatewaySessionHost["toolContent"]>[1]): ReturnType<GatewaySessionHost["toolContent"]> {
  const entry = ctx.methods.stored(sessionId);
  const runtime = !entry.archived && !entry.sleeping ? ctx.host.collection.get(sessionId) : undefined;
  const manager = runtime?.session.sessionManager ?? entry.manager;
  const found = findToolContent(manager.getBranch(), runtime?.session.state.streamingMessage, runtime?.extensionUi.toolExecution(toolCallId), toolCallId);
  if (!found) throw new WireError("NOT_FOUND", "Tool call content is not present in this SDK session.");
  const { args, argumentsError, result } = found;
  return {
    sessionId: entry.sessionId, toolCallId,
    ...(args === undefined ? {} : { args, inputVersion: toolContentVersion(argumentsError === undefined ? args : { args, argumentsError }) }),
    ...(argumentsError === undefined ? {} : { argumentsError }),
    ...(result === undefined ? {} : { result, outputVersion: toolContentVersion(result) }),
  };
}
