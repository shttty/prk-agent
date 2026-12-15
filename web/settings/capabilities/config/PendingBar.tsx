import { useTranslation } from "react-i18next";
import type { ConfigField, ConfigValues } from "../capability-types.ts";
import { changedKeys } from "./changed-keys.ts";
import { shown } from "./shown.ts";
import { getPath } from "./get-path.ts";
import { Button } from "@mantine/core";
type PendingBarProps = { fields: ConfigField[]; values: ConfigValues; draft: ConfigValues; file: string; busy: boolean; onWrite: (keys: string[]) => void | Promise<void>; onReset: () => void };

export function PendingBar({ fields, values, draft, file, busy, onWrite, onReset }: PendingBarProps) {
  const { t } = useTranslation();
  const keys = changedKeys(fields, values, draft);
  if (!keys.length) return null;
  const byKey = new Map(fields.map((field) => [field.key, field]));
  return <div className="config-pending" id="config-pending" data-count={keys.length}>
    <div className="config-pending-text">
      <b>{t("capabilities.pending.changes", { count: keys.length })}</b>{t("capabilities.pending.destination")}<code>{file}</code>
      <div className="config-pending-list">{keys.slice(0, 4).map((key) => <div key={key} data-pending-key={key}>{key}: <s>{shown(byKey.get(key), getPath(values, key))}</s> → {shown(byKey.get(key), getPath(draft, key))}</div>)}
        {keys.length > 4 ? <div>{t("capabilities.pending.more", { count: keys.length - 4 })}</div> : null}</div>
    </div>
    <div className="config-pending-actions">
      <Button size="xs" variant="default" data-action="config-reset" disabled={busy} onClick={onReset}>{t("capabilities.pending.reset")}</Button>
      <Button size="xs" data-action="config-write" loading={busy} onClick={() => void onWrite(keys)}>{t("capabilities.pending.write")}</Button>
    </div>
  </div>;
}
