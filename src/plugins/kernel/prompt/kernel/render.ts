import type { KernelPromptInput } from "./prompt-types.ts";
import { renderStubs } from "./render-stubs.ts";

export function renderKernel(input: KernelPromptInput): string {
  const yielded = "Yielded cell: end the turn; completion and running checkpoints wake you. Keep processes attached to the cell for completion tracking.";
  if (input.language === "bun") return [
    "Bun cells: use top-level await, return or display, and globalThis.name for shared state. For cancellable waits use cell.sleep/connect/fetch/resolve/spawn; for prepared packages use cell.import. Unmanaged waits or synchronous blocking can require a kernel restart.",
    input.asyncExecution ? yielded : "Foreground mode: kernel_code waits for completion.",
  ].join("\n");
  const helpers = input.helpers.filter(({ name, available, moduleOnly }) => available !== false && !moduleOnly && input.kernelCapabilities(name));
  const offered = (name: string) => helpers.some((helper) => helper.name === name);
  const hasFileModule = helpers.some(({ module }) => module === "files");
  const fileHelpers = ["read", "write", "edit", "sub", "grep", "find"].filter(offered);
  const shellExamples = offered("bash") ? ", or bash() with cat/head/tail/sed/rg/find/heredocs" : "";
  const processHint = offered("bash") && offered("pkill") ? "Use pkill() instead of shell pkill or killall." : "";
  const readFirst = fileHelpers.includes("write") && offered("read")
    ? " Before overwriting, follow read()'s next_offset through EOF."
    : "";
  const binLine = input.binaryPrompt();
  return [
    ...(input.kernelScoped === false ? [] : ["Near the kernel memory limit, delete large objects or reset the kernel."]),
    input.asyncExecution
      ? `${yielded}${input.cellTools ? " Call kernel_read and kernel_interrupt as model tools, outside the running cell." : ""}`
      : "Foreground mode: kernel_code waits for completion. Previously yielded cells still report completion; while active, inspect or stop them by cell_id.",
    ...(helpers.length ? ["Target files: use the helpers below from the session cwd. Use help(name) for details and `__prk__.<name>` to recover a shadowed helper."] : []),
    ...(binLine && offered("tool_bin") ? [binLine] : []),
    ...(input.toolLibrary && input.autoTools && offered("tool") ? ["Save only reusable, deterministic, synchronous functions; use a similar name for a new version."] : []),
    ...(hasFileModule ? [
      "Prefer preinstalled helpers and Gateway tools. NEVER bypass them with custom put/replace helpers, Path.read_text/Path.write_text, open()" + shellExamples + "." + (processHint ? ` ${processHint}` : ""),
      "For file reads, writes, searches, and edits, you MUST use the offered helpers: " + fileHelpers.join("/") + "." + readFirst,
      ...(offered("edit") && offered("sub") ? ["Use edit() when you have refs; use sub() when you know the text to replace."] : []),
      "If a Gateway tool is missing or unlisted, use gateway.search(query) or gateway.describe() to find it. Call gateway.describe(name) to inspect its stub before calling it.",
    ] : []),
    ...(!hasFileModule && processHint ? [processHint] : []),
    ...(helpers.length ? [renderStubs(helpers)] : []),
  ].join("\n");
}
