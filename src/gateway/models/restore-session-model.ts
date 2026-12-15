import { WireError } from "../wire/create-error.ts";
import type { SessionManager } from "@earendil-works/pi-coding-agent";
import type { HostContext } from "../host/host-state.ts";
import type { SessionRuntimeDependencies } from "../../sessions/runtime/runtime-types.ts";
import type { NativeSessionState } from "../../sessions/history/history-types.ts";
import type { DerivedSessionInfo } from "../../plugins/sessions/session-types.ts";
import { readNativeSessionState } from "../../sessions/history/read-native-session-state.ts";

export function restoreSessionModel(ctx: HostContext, sessionId: string, base: SessionRuntimeDependencies, manager: SessionManager, native: NativeSessionState, derived?: DerivedSessionInfo): Pick<SessionRuntimeDependencies, "model" | "thinkingLevel" | "onModelFallback"> {
  const spec = native.model ?? derived?.model;
  if (!spec) return {};
  const model = base.modelRuntime.getAvailableSnapshot().find((entry) => `${entry.provider}/${entry.id}` === spec);
  if (model) return { model, thinkingLevel: native.thinkingLevel ?? (native.model === undefined ? derived?.thinkingLevel : undefined) ?? base.thinkingLevel };
  // Let the SDK resolve the new default; publish the actual result, not a second guess at Pi's selection.
  return {
    model: undefined,
    thinkingLevel: native.thinkingLevel ?? derived?.thinkingLevel ?? base.thinkingLevel,
    onModelFallback(session, previousModel = spec) {
      if (!session.model) throw new WireError("UNAVAILABLE", `The original model ${previousModel} is unavailable and Pi found no fallback model.`, { reason: "model-fallback-unavailable", previousModel });
      const fallback = session.model;
      const fallbackSpec = `${fallback.provider}/${fallback.id}`;
      const current = readNativeSessionState(manager, ctx.host.config.limits);
      if (current.model !== fallbackSpec) manager.appendModelChange(fallback.provider, fallback.id);
      if (current.thinkingLevel !== session.thinkingLevel) manager.appendThinkingLevelChange(session.thinkingLevel);
      const notice = { previousModel, model: fallbackSpec };
      ctx.models.modelFallbacks.set(sessionId, notice);
      console.error(`[${new Date().toISOString()}] Session ${sessionId}: ${previousModel} is unavailable; switched to ${fallbackSpec}.`);
    },
  };
}
