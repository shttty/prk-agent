import { useContext } from "react";
import { createPortal } from "react-dom";
import { useAuiState } from "@assistant-ui/react";
import { IconChevronRight, IconListDetails, IconMail } from "@tabler/icons-react";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { statusTone } from "../../sessions/details/status-tone.ts";
import { PackedButton } from "./PackedButton.tsx";
import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { LetterList } from "../../chat/composer/LetterList.tsx";
import { ToolActivity } from "../../chat/composer/run-stage/ToolActivity.tsx";
import { turnActivity } from "../../chat/composer/turn-activity.ts";
import { MonitorSlot } from "./monitor-slot.ts";

/** Use the active thread for both expanded rows and footer counts. */
export function MonitorActivity() {
  const slot = useContext(MonitorSlot);
  return slot && createPortal(<ActivitySections packed={slot.host.dataset.packed === "true"} afterClose={slot.afterClose} />, slot.host);
}

function ActivitySections({ packed, afterClose }: { packed: boolean; afterClose: (next: () => void) => void }) {
  const { t } = useTranslation();
  const messages = useAuiState(({ thread }) => thread.messages);
  const { tools, letters } = turnActivity(messages);
  const state = useWorkbench(store => store.session.snapshot?.state);
  if (packed) return <>
    <PackedButton part="tools" icon={IconListDetails} name={t("monitor.panel.activity")} count={tools.length} tone={statusTone(state)} />
    <PackedButton part="letters" icon={IconMail} name={t("monitor.panel.letters")} count={letters.length} />
  </>;
  return <>
    <details open className="pi-monitor-section pi-monitor-activity" data-activity="tools">
      <summary>{t("monitor.panel.activity")} <span>{tools.length}</span><IconChevronRight size={15} stroke={1.6} /></summary>
      {tools.length ? <ToolActivity tools={tools} /> : <Text c="dimmed" size="sm">{t("monitor.panel.noTools")}</Text>}
    </details>
    <details open className="pi-monitor-section pi-monitor-activity" data-activity="letters">
      <summary>{t("monitor.panel.letters")} <span>{letters.length}</span><IconChevronRight size={15} stroke={1.6} /></summary>
      <LetterList letters={letters} close={afterClose} />
    </details>
  </>;
}
