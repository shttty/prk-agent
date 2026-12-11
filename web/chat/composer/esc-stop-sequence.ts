export const ESC_STOP_WINDOW_MS = 2500;

export type EscStopArmed = { bindingKey: string; armedAt: number } | null;
export type EscStopStep = { action: "ignore" | "arm" | "stop"; armed: EscStopArmed };

/**
 * Two-press Escape state step bound to the active session/operation key.
 * A first press arms for `windowMs`; a second press for the exact same binding stops;
 * any session/operation switch or expiry starts fresh instead of stopping a different run.
 */
export function stepEscStop(
  armed: EscStopArmed,
  bindingKey: string | null,
  now: number,
  windowMs: number = ESC_STOP_WINDOW_MS,
): EscStopStep {
  if (!bindingKey) return { action: "ignore", armed: null };
  if (armed && armed.bindingKey === bindingKey && now - armed.armedAt >= 0 && now - armed.armedAt <= windowMs) {
    return { action: "stop", armed: null };
  }
  return { action: "arm", armed: { bindingKey, armedAt: now } };
}
