import { useTranslation } from "react-i18next";
import { Select } from "@mantine/core";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import type { SendQueue } from "../../workbench/store/messages/message-types.ts";
import { QUEUE_LABELS } from "../../chat/composer/composer-constants.js";

/** How a message sent while a reply runs is delivered by default (workbench state `queue`, as before: page memory).
 * Ctrl/Cmd+Enter still reverses it for one message. */
type QueueSettingProps = { queue: SendQueue; disabled: boolean; actions: WorkbenchActions };

export function QueueSetting({ queue, disabled, actions }: QueueSettingProps) {
  const { t } = useTranslation();
  return <Select
    id="queue-select"
    label={t("sessionDetails.queueSetting.label")}
    description={t("sessionDetails.queueSetting.hint")}
    size="sm"
    value={queue}
    onChange={(value) => { if (value === "steer" || value === "followUp") actions.setQueue(value); }}
    data={Object.entries(QUEUE_LABELS).map(([value, label]) => ({ value, label }))}
    disabled={disabled}
    allowDeselect={false}
    comboboxProps={{ withinPortal: true }}
  />;
}
