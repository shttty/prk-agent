import type { Options } from "../content-types.ts";
import { KERNEL_FAILURE_LINES } from "../../../../shared/kernel-output.ts";

export function limitPreview(rows: string[], options: Options, failure = false) {
  const limit = Math.min(options.maxLines, failure ? KERNEL_FAILURE_LINES : 20);
  const window = (failure ? rows.slice(-limit) : rows.slice(0, limit)).join("\n");
  const maxBytes = Math.min(options.maxBytes, 2048);
  let bounded = "";
  let used = 0;
  for (const character of failure ? Array.from(window.slice(-maxBytes)).reverse() : window) {
    const size = Buffer.byteLength(character, "utf8");
    if (used + size > maxBytes) break;
    bounded = failure ? character + bounded : bounded + character;
    used += size;
  }
  return bounded;
}
