import { useTranslation } from "react-i18next";
import type { ConfigurationIssue } from "../../../src/gateway/wire/web-types.ts";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { issueLabel } from "./issue-label.ts";

/** In the session dialogs: the chosen instance cannot run anything until its settings are completed. */
export function ConfigurationIssueNotice({ issue }: { issue: ConfigurationIssue | undefined }) {
  const { t } = useTranslation();
  if (!issue) return null;
  return <InlineAlert color="yellow" size="sm" data-configuration-issue={issue.code}>{t("instances.issue.notice", { issue: issueLabel(issue) })}</InlineAlert>;
}
