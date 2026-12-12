import type { NativeSessionState } from "../history/history-types.ts";
import type { SpeedLevel } from "./speed-level.ts";

export function selectedSpeed(settings: NativeSessionState, model: string | undefined, defaultSpeed: SpeedLevel): SpeedLevel {
  return settings.speed && settings.speed.model === model ? settings.speed.level : defaultSpeed;
}
