import { ActionIcon } from "@mantine/core";
import { IconCircleDot, IconPlayerRecordFilled } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";

export function ReplayMark({ mobile = false }: { mobile?: boolean }) {
  const { t } = useTranslation();
  const recordingEvents = useWorkbench(state => state.recordingEvents);
  const title = t("settings.recording.mark");
  return recordingEvents && <ActionIcon id="mark-telemetry" data-action="mark-replay" color="red" variant={mobile ? "subtle" : "light"} size={mobile ? 34 : 32} flex="none"
    title={title} aria-label={title} onClick={recordingEvents.mark}>
    {mobile ? <IconCircleDot color="var(--pi-danger)" size={21} stroke={1.8} /> : <IconPlayerRecordFilled size={18} stroke={1.6} />}
  </ActionIcon>;
}
