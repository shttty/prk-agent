import { SETTINGS_COMMANDS } from "./settings-command-constants.ts";

/** The settings section a draft such as `/login` opens, or null when the draft is not one of the Web's own commands. */
export function settingsCommandSection(draft: string): string | null {
  const name = /^\/(\S+)(?:\s|$)/.exec(draft.trim())?.[1];
  return SETTINGS_COMMANDS.find((command) => command.name === name)?.section ?? null;
}
