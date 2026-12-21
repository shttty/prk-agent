import { ActionIcon } from "@mantine/core";
import { IconPlayerRecordFilled } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";

export function TelemetryMark({ mobile = false }: { mobile?: boolean }) {
  const { t } = useTranslation();
  const telemetry = useWorkbench(state => state.telemetry);
  const title = t("settings.telemetry.mark");
  return telemetry && <ActionIcon id="mark-telemetry" data-action="mark-replay" color="red" variant="light" size={mobile ? 34 : 32} flex="none"
    title={title} aria-label={title} onClick={telemetry.mark}><IconPlayerRecordFilled size={18} stroke={1.6} /></ActionIcon>;
}
