import { useContext } from "react";
import { createPortal } from "react-dom";
import { useAuiState } from "@assistant-ui/react";
import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { LetterList } from "../../chat/composer/LetterList.tsx";
import { ToolActivity } from "../../chat/composer/run-stage/ToolActivity.tsx";
import { turnActivity } from "../../chat/composer/turn-activity.ts";
import { MonitorSlot } from "./monitor-slot.ts";

/** Only subscribe to the active thread while the monitor overview is visible. */
export function MonitorActivity() {
  const slot = useContext(MonitorSlot);
  return slot && createPortal(<ActivitySections afterClose={slot.afterClose} />, slot.host);
}

function ActivitySections({ afterClose }: { afterClose: (next: () => void) => void }) {
  const { t } = useTranslation();
  const messages = useAuiState(({ thread }) => thread.messages);
  const { tools, letters } = turnActivity(messages);
  return <>
    <details open className="pi-monitor-section pi-monitor-activity" data-activity="tools">
      <summary>{t("monitor.panel.activity")} · {tools.length}</summary>
      {tools.length ? <ToolActivity tools={tools} /> : <Text c="dimmed" size="sm">{t("monitor.panel.noTools")}</Text>}
    </details>
    <details open className="pi-monitor-section pi-monitor-activity" data-activity="letters">
      <summary>{t("monitor.panel.letters")} · {letters.length}</summary>
      <LetterList letters={letters} close={afterClose} />
    </details>
  </>;
}
