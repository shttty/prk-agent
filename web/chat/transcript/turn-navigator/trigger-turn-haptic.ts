import { HAPTIC_STEP_MS, HAPTIC_TENTH_MS, HAPTIC_TENTH_THROTTLE_MS, HAPTIC_THROTTLE_MS } from "./fisheye-constants.ts";

/** Fire throttled short vibration on touch turn switches (slightly firmer every 10th turn); no-op when unsupported. */
export function triggerTurnHaptic(
  turn: number,
  lastPulse: { current: number },
  options?: { readonly force?: boolean; readonly now?: number; readonly vibrate?: (pattern: number) => boolean },
): number | null {
  const vibrate = options?.vibrate ?? (typeof navigator !== "undefined" && typeof navigator.vibrate === "function"
    ? (ms: number) => navigator.vibrate(ms)
    : null);
  if (!vibrate) return null;
  const now = options?.now ?? performance.now();
  const isTenth = turn > 0 && turn % 10 === 0;
  const minGap = isTenth ? HAPTIC_TENTH_THROTTLE_MS : HAPTIC_THROTTLE_MS;
  if (!options?.force && now - lastPulse.current < minGap) return null;
  const duration = isTenth ? HAPTIC_TENTH_MS : HAPTIC_STEP_MS;
  lastPulse.current = now;
  try {
    vibrate(duration);
  } catch {
    return null;
  }
  return duration;
}
