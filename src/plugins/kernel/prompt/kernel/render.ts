import type { KernelPromptInput } from "./prompt-types.ts";
import { renderStubs } from "./render-stubs.ts";

const FILE_ROLES: readonly (readonly [string, string])[] = [
  ["read", "read() pages files with N#hhh refs"],
  ["grep", "grep() searches contents"],
  ["find", "find() searches paths"],
  ["edit", "edit() changes lines by ref"],
  ["sub", "sub() replaces known text"],
  ["write", "write() writes whole files"],
];

export function renderKernel(input: KernelPromptInput): string {
  const yielded = "Yielded cell: end the turn; completion and running checkpoints wake you. Keep processes attached to the cell for completion tracking.";
  const helpers = input.helpers.filter(({ name, available, moduleOnly }) => available !== false && !moduleOnly && input.kernelCapabilities(name));
  const offered = (name: string) => helpers.some((helper) => helper.name === name);
  const hasFileModule = helpers.some(({ module }) => module === "files");
  const fileRoles = FILE_ROLES.filter(([name]) => offered(name)).map(([, role]) => role);
  const refCheck = offered("edit") ? " Edits verify each ref's hash, so they apply only to lines as last shown." : "";
  const processHint = offered("bash") && offered("pkill") ? "Use pkill() to signal processes." : "";
  const readFirst = offered("write") && offered("read")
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
    ...(hasFileModule && fileRoles.length ? [`${fileRoles.join("; ")}.${refCheck}${readFirst}${processHint ? ` ${processHint}` : ""}`] : []),
    ...(!(hasFileModule && fileRoles.length) && processHint ? [processHint] : []),
    ...(helpers.length ? [renderStubs(helpers)] : []),
  ].join("\n");
}
