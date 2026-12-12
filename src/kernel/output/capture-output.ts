import { kernelResults } from "../../../shared/kernel-results.ts";
import type { CapturedOutput } from "./captured-types.ts";

export function addOutput(state: CapturedOutput, value: string, options: { maxOutputChars: number }, shape?: unknown): void {
  if (!value) return;
  const limit = options.maxOutputChars;
  if (!state.truncated && state.text.length + value.length <= limit) {
    state.text += value;
    if (shape && value.endsWith("\n") && (state.results?.length ?? 0) < 64) {
      const end = state.text.length - 1;
      const part = kernelResults(state.text, [{ start: state.text.length - value.length, end, shape }])?.[0];
      if (part) {
        const bytes = (state.resultBytes ?? 1) + Buffer.byteLength(JSON.stringify(part)) + 1;
        if (bytes <= 8192) {
          (state.results ??= []).push(part);
          state.resultBytes = bytes;
        }
      }
    }
    return;
  }
  const combined = (state.truncated ? state.tail : state.text) + value;
  let start = Math.max(0, combined.length - Math.floor(limit / 2));
  if (/[\uDC00-\uDFFF]/u.test(combined[start] ?? "")) start++;
  if (!state.truncated) {
    let end = Math.ceil(limit / 2);
    if (/[\uDC00-\uDFFF]/u.test(combined[end] ?? "")) end--;
    state.text = combined.slice(0, end);
    state.omittedChars = start - end;
  } else state.omittedChars += start;
  state.tail = combined.slice(start);
  state.truncated = true;
}
