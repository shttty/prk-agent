import type { Options } from "../content-types.ts";
import { KERNEL_FAILURE_LINES } from "../../../../shared/kernel-output.ts";
import { TOOL_FOLD_LINES } from "../../../../shared/tool-content-constants.ts";

export function limitPreview(rows: string[], options: Options, failure = false) {
  const limit = Math.min(options.maxLines, failure ? KERNEL_FAILURE_LINES : TOOL_FOLD_LINES);
  // Keep the final LF for copying, without counting it as an extra display row.
  const window = rows.slice(-limit - Number(rows.at(-1) === "")).join("\n");
  const maxBytes = Math.min(options.maxBytes, 2048);
  let bounded = "";
  let used = 0;
  for (const character of Array.from(window.slice(-maxBytes - 1)).reverse()) {
    const size = Buffer.byteLength(character, "utf8");
    if (used + size > maxBytes) break;
    bounded = character + bounded;
    used += size;
  }
  return bounded;
}
