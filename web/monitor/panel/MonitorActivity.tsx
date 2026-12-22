import { useContext } from "react";
import { createPortal } from "react-dom";
import { useAuiState } from "@assistant-ui/react";
import { IconChevronRight, IconListCheck, IconMail } from "@tabler/icons-react";
import { PackedButton } from "./PackedButton.tsx";
import { useTranslation } from "react-i18next";
import { LetterList } from "../../chat/composer/LetterList.tsx";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { runLetters } from "./run-letters.ts";
import TodoDock from "../../chat/extension-ui/widgets/todo/TodoDock.tsx";
import { useTodoData } from "../../chat/extension-ui/widgets/todo/use-todo-data.ts";
import { MonitorSlot } from "./monitor-slot.ts";

/** Use the active thread for both expanded rows and footer counts. */
export function MonitorActivity() {
  const slot = useContext(MonitorSlot);
  return slot && createPortal(<ActivitySections packed={slot.host.dataset.packed === "true"} afterClose={slot.afterClose} />, slot.host);
}

/** The todo list and the running operation's letters; a section with nothing in it is left out whole. */
function ActivitySections({ packed, afterClose }: { packed: boolean; afterClose: (next: () => void) => void }) {
  const { t } = useTranslation();
  const messages = useAuiState(({ thread }) => thread.messages);
  const startedAt = useWorkbench((state) => state.session.snapshot?.operation?.startedAt);
  const letters = runLetters(messages, startedAt);
  const todo = useTodoData();
  if (packed) return <>
    <PackedButton part="todo" icon={IconListCheck} name={t("monitor.panel.todo")} count={todo?.total ?? 0} value={todo ? `${todo.done}/${todo.total}` : undefined} />
    <PackedButton part="letters" icon={IconMail} name={t("monitor.panel.letters")} count={letters.length} />
  </>;
  return <>
    {todo && <div className="pi-monitor-section pi-monitor-activity" data-activity="todo"><TodoDock data={todo} /></div>}
    {letters.length > 0 && <details open className="pi-monitor-section pi-monitor-activity" data-activity="letters">
      <summary>{t("monitor.panel.letters")} <span>{letters.length}</span><IconChevronRight size={15} stroke={1.6} /></summary>
      <LetterList letters={letters} close={afterClose} />
    </details>}
  </>;
}
