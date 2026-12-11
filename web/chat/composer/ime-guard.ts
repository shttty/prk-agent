export const IME_GUARD_MS = 10;

export type ImeGuardInput = {
  composing: boolean;
  compositionEndAt: number;
  isComposing?: boolean;
  keyCode?: number;
};

/** True while an IME composition is active or inside Safari/WebKit's post-compositionend keydown window. */
export function isImeGuarded(
  input: ImeGuardInput,
  now: number = performance.now(),
  guardMs: number = IME_GUARD_MS,
): boolean {
  if (input.composing || input.isComposing || input.keyCode === 229) return true;
  if (input.compositionEndAt <= 0) return false;
  const elapsed = now - input.compositionEndAt;
  return elapsed >= 0 && elapsed <= guardMs;
}
