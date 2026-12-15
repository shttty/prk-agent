import type { PtyEntry } from "./terminal-state.ts";
import { WireError } from "../../gateway/wire/create-error.ts";

/** Consumes only the wrapper's first record, not an input acknowledgement. */
export function readHandshake(entry: PtyEntry, data: string): string {
  if (entry.shellPid !== undefined) return data;
  const prefix = `\x1b]777;prk;${entry.generation};`;
  const text = entry.startupText + data;
  // An explicitly configured program can write its prompt as soon as exec succeeds, before its wrapper publishes identity.
  const start = entry.shells === undefined ? 0 : text.indexOf(prefix);
  if (start < 0) {
    const split = Math.max(0, text.length - prefix.length + 1);
    entry.startupText = text.slice(split);
    return text.slice(0, split);
  }
  const end = text.indexOf("\x07", start + prefix.length);
  const maximum = prefix.length + (entry.shells === undefined ? 2 * String(Number.MAX_SAFE_INTEGER).length + 2 + "normal-close-only".length : "error;0;".length + 512);
  if ((end < 0 ? text.length : end) - start > maximum || !prefix.startsWith(text.slice(start, start + prefix.length))) throw new Error("Invalid PTY shell startup record.");
  const output = text.slice(0, start);
  if (end < 0) { entry.startupText = text.slice(start); return output; }
  const identity = text.slice(start + prefix.length, end);
  if (entry.shells !== undefined && /^error;[012];/u.test(identity)) {
    const shell = entry.shells[Number(identity["error;".length])] ?? "/bin/bash";
    const error = identity.slice("error;0;".length);
    throw new WireError("UNAVAILABLE", `Could not start terminal shell ${shell}: ${error}`, { reason: "shell-exec", shell, error });
  }
  const [wrapper, shell, cleanup, extra] = identity.split(";");
  const pids = [Number(wrapper), Number(shell)];
  if (extra !== undefined || !pids.every((pid) => Number.isSafeInteger(pid) && pid > 0) || (cleanup !== "linux-pdeathsig" && cleanup !== "normal-close-only")) throw new Error("Invalid PTY shell identity.");
  [entry.wrapperPid, entry.shellPid] = pids;
  entry.cleanup = cleanup;
  entry.startupText = "";
  entry.resolveHandshake();
  return output + text.slice(end + 1);
}
