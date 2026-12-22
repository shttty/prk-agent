import type { NativeActionRequest, NativeActionResult } from "../../../gateway/wire/wire-types.ts";
import { WireError } from "../../../gateway/wire/create-error.ts";
import { readNativeSessionState } from "../../history/read-native-session-state.ts";
import { speedLevel } from "../../session-settings/speed-level.ts";
import { supportsSpeed } from "../../session-settings/supports-speed.ts";
import { actionFailure } from "../dispatch/action-failure.ts";
import { result } from "../dispatch/format-action-result.ts";
import type { NativeContext, NativeTarget } from "../native-types.ts";
import { availableModel } from "./select-available-model.ts";

export async function setSpeed(ctx: NativeContext, target: NativeTarget, request: NativeActionRequest): Promise<NativeActionResult> {
  try {
    const { level, model } = request.args ?? {};
    if (Object.keys(request.args ?? {}).length !== 2 || !speedLevel(level) || typeof model !== "string") {
      throw new WireError("INVALID_REQUEST", "Expected model and speed level: standard, fast or ultrafast.", { reason: "speed-args-invalid" });
    }
    const current = target.session?.model;
    const spec = current ? `${current.provider}/${current.id}` : readNativeSessionState(target.manager, ctx.limits).model;
    if (model !== spec || !supportsSpeed(availableModel(target, model))) {
      throw new WireError("INVALID_REQUEST", "Speed requires the current GPT Responses model.", { reason: "speed-unsupported" });
    }
    await ctx.options.saveSpeedDefault?.(level);
    const manager = target.session?.sessionManager ?? target.manager;
    manager.appendCustomEntry("gateway-native-session-state", {
      version: 1, speed: { sessionId: target.sessionId, model, level },
    });
    return result(request, "completed", "Speed preference saved.", { speed: level });
  } catch (error) { return actionFailure(request, error); }
}
