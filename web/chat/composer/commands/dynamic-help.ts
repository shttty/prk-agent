import { t } from "../../../i18n/assemble-i18n.ts";
import type { CommandHelp, NativeCommand } from "../composer-types.ts";
import { SUMMARY_LIMIT } from "./command-text.ts";
export function dynamicHelp(command: NativeCommand, description: string): CommandHelp | null {
  const args = command.arguments ?? [];
  if (description.length <= SUMMARY_LIMIT && !args.length) return null;
  return {
    usage: [`/${command.name}${args.map((argument) => (argument.required ? ` <${argument.name}>` : ` [${argument.name}]`)).join("")}`],
    body: description ? [description] : [],
    notes: args.map((argument) => argument.description
      ? t(argument.required ? "composer.argument.requiredDescription" : "composer.argument.description", { name: argument.name, description: argument.description })
      : argument.required ? t("composer.argument.required", { name: argument.name }) : argument.name),
  };
}
