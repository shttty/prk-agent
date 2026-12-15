import { t } from "../../i18n/assemble-i18n.ts";
// What an instance still needs before it can run anything (the Gateway's `configurationIssue.code`; an unknown code reads as a generic hint).

export function issueLabel(issue: { code: string } | undefined): string {
  return issue?.code === "SSH_COMMAND_REQUIRED" ? t("instances.issue.command") : t("instances.issue.incomplete");
}
