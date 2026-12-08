import type { ComposerCommand, NativeCommand } from "../composer-types.ts";
import { COMMAND_HELP } from "./command-text.ts";
import { dynamicHelp } from "./dynamic-help.ts";
import { SETTINGS_COMMANDS } from "./settings-command-constants.ts";
/**
 * Commands the Web composer lists in "/", in catalog order: advertised Web builtins
 * plus loaded skills, prompt templates and extension commands, then the Web's own
 * settings shortcuts (/login, /logout). Never gated on session state.
 */
export function webCommands(commands: readonly NativeCommand[]): ComposerCommand[] {
  const catalog = commands.flatMap((command): ComposerCommand[] => {
    if (command.hidden === true) return [];
    if (command.source === "skill" && command.availability?.enabled === false) return [];
    const builtin = command.source === "builtin";
    if (builtin && SETTINGS_COMMANDS.some((local) => local.name === command.name)) return [];
    const copy = builtin ? COMMAND_HELP[command.name] : null;
    if (builtin && !copy) return [];
    const description = typeof command.description === "string" ? command.description.trim() : "";
    const summary = copy?.summary || description;
    const help = copy ? copy.help : dynamicHelp(command, description);
    return [{ ...command, summary, help }];
  });
  const local = SETTINGS_COMMANDS.map(({ name, summary, help }): ComposerCommand => ({ name, source: "web", summary, help }));
  return [...catalog, ...local];
}
