import { posix } from "node:path";
import { createBashCommand } from "./create-bash-command.ts";
import { createBashRc } from "./create-bash-rc.ts";
import { HUMAN_BASH_COMMAND } from "./human-bash.ts";
import { INHERITED_TERMINAL_IDENTITY, TERMINAL_IDENTITY } from "./terminal-identity-constants.ts";

export async function createHumanShellCommand(shells: string[], integrationDirectory: () => Promise<string | undefined>): Promise<string[]> {
  // Stage the zsh resource when requested, but the target chooses the executable and its integration.
  const bundle = shells.some((shell) => posix.basename(shell) === "zsh") ? await integrationDirectory() : undefined;
  const rc = createBashRc();
  return ["--shell", JSON.stringify({
    shells, bashCommands: shells.map((shell) => createBashCommand(rc, shell)), builtin: HUMAN_BASH_COMMAND,
    unset: INHERITED_TERMINAL_IDENTITY.join(" ").split(" "), env: TERMINAL_IDENTITY,
    zshIntegration: bundle && posix.join(bundle, "zsh"),
  })];
}
