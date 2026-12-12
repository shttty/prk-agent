import type { SessionManager } from "@earendil-works/pi-coding-agent";
import { type LimitsOptions, DEFAULT_LIMITS_OPTIONS } from "../../config/limits/limits-options.ts";
import type { NativeSessionState } from "./history-types.ts";
import { activeModelAndThinking } from "./metadata/read-model-and-thinking.ts";
import { reuseProjection } from "./projection-cache/reuse-projection.ts";
import { readNativeSettings } from "./read-native-settings.ts";

export function readNativeSessionState(manager: SessionManager, limits: LimitsOptions = DEFAULT_LIMITS_OPTIONS): NativeSessionState {
  return reuseProjection(manager, "native-state", limits, () => Object.freeze({
    ...activeModelAndThinking(manager, limits),
    ...readNativeSettings(manager, limits),
  }));
}
