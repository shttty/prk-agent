import { useTranslation } from "react-i18next";
import type { MemoryChange } from "../../../src/gateway/wire/web-types.ts";
import { actionNames } from "./memory-notice-constants.ts";
export function Changes({ changes }: { changes: readonly MemoryChange[] }) {
  const { t } = useTranslation();
  return <div className="pi-memory-changes">{changes.map((change, index) => <section key={index} data-memory-change={change.action} data-target={change.target}>
    <div className="pi-memory-change-heading">{change.instance ? t("memoryNotice.changes.instanceHeading", { target: change.target, instance: change.instance, action: t(actionNames[change.action]) }) : t("memoryNotice.changes.heading", { target: change.target, action: t(actionNames[change.action]) })}</div>
    <div className="pi-memory-diff">
      {change.before !== undefined ? <div data-side="before"><span>{t("memoryNotice.changes.before")}</span><p>{change.before}</p></div> : null}
      {change.after !== undefined ? <div data-side="after"><span>{change.before === undefined ? t("memoryNotice.changes.added") : t("memoryNotice.changes.after")}</span><p>{change.after}</p></div> : null}
    </div>
  </section>)}</div>;
}
