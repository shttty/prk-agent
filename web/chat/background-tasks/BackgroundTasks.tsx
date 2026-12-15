import { useTranslation } from "react-i18next";
import "../extension-ui/widgets/todo/todo.css";
import "./background-tasks.css";
import { useContext, useState } from "react";
import { PhoneActivityContext } from "../composer/phone-activity-context.ts";
import type { MouseEvent } from "react";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import type { KernelEvent } from "../conversation/conversation-types.ts";
import type { BackgroundTask, KernelCell, TerminalTask } from "./background-task-types.ts";
import { IconChevronUp } from "@tabler/icons-react";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { useWorkbenchStore } from "../../workbench/subscription/use-workbench-store.ts";
import { cellStopKey } from "../../workbench/store/messages/cell-stop-key.js";
import { formatElapsed } from "../transcript/tool-calls/format-elapsed.ts";
import { useTicker } from "../transcript/tool-calls/use-ticker.ts";
import { interruptTerminal } from "../../workspace/terminal/interrupt-terminal.js";
import { backgroundTasks } from "./background-tasks.ts";
import { readFoldPreference } from "./read-fold-preference.ts";
import { saveFoldPreference } from "./save-fold-preference.ts";
import { taskElapsed } from "./task-elapsed.ts";
import { BackgroundTaskRow } from "./BackgroundTaskRow.tsx";

const NO_CELLS: readonly KernelCell[] = [];

type BackgroundTasksProps = { sessionId: string; actions: ChatActions; onViewTerminal: (sessionId: string, task: TerminalTask) => void; onRevealKernel: (event: { preventDefault: () => void }, cell: KernelEvent) => void };

export function BackgroundTasks({ sessionId, actions, onViewTerminal, onRevealKernel }: BackgroundTasksProps) {
  const { t } = useTranslation();
  const store = useWorkbenchStore();
  const streamId = useWorkbench((state) => state.session.streamId);
  const cells = useWorkbench((state) => state.session.snapshot?.sessionId === sessionId ? state.session.snapshot.kernel?.activeCells ?? NO_CELLS : NO_CELLS);
  const terminals = useWorkbench((state) => state.session.snapshot?.sessionId === sessionId ? state.session.snapshot.terminals : null);
  const prompts = useWorkbench((state) => state.session.extensionUi?.prompts);
  const connected = useWorkbench((state) => state.session.connection === "connected");
  const pending = useWorkbench((state) => state.session.pending);
  const phone = useContext(PhoneActivityContext);
  const [savedOpen, setSavedOpen] = useState(() => readFoldPreference(sessionId));
  const open = phone?.panel === undefined ? savedOpen : phone.panel === "tasks";
  const tasks = backgroundTasks(cells, terminals);
  const now = useTicker(tasks.some((task) => !task.waitingForAsk));
  const waiting = tasks.filter((task) => task.waitingForAsk).length;
  if (!tasks.length) return null;
  const toggle = () => {
    saveFoldPreference(sessionId, !open);
    setSavedOpen(!open);
    phone?.select(open ? null : "tasks");
  };
  const askId = (task: BackgroundTask) => prompts?.find((prompt) => prompt.kind === "ask" && prompt.cellId === task.cellId && prompt.kernelId === task.kernelId)?.id;
  const view = (event: MouseEvent<HTMLButtonElement>, task: BackgroundTask) => {
    phone?.select(null);
    if (task.kind === "terminal") { onViewTerminal(sessionId, task); return; }
    if (!task.waitingForAsk) { onRevealKernel(event, { ...task, sessionId }); return; }
    const ask = askId(task);
    if (!ask) return;
    const id = CSS.escape(ask);
    const card = document.querySelector<HTMLElement>(`[data-ask-id="${id}"], [data-ask-collapsed="${id}"]`);
    card?.scrollIntoView({ block: "nearest" });
    if (card?.dataset.askCollapsed) card.click();
    else card?.focus({ preventScroll: true });
  };
  const interrupt = (task: BackgroundTask) => {
    if (task.kind === "kernel") {
      void actions.cancelOperation({ sessionId, streamId, cellOnly: true, cell: { kernelId: task.kernelId, cellId: task.cellId } });
      return;
    }
    const isCurrent = () => {
      const state = store.getSnapshot();
      return state.selectedSessionId === sessionId && state.session.streamId === streamId && state.session.connection === "connected"
        && state.session.snapshot?.terminals?.some((terminal) => terminal.name === task.name && terminal.generation === task.generation && terminal.runningCommand?.id === task.commandId) === true;
    };
    interruptTerminal(actions.api, sessionId, task, isCurrent, () => actions.setNotice(t("backgroundTasks.dock.failed"), "warning"));
  };
  // A stop is pending per cell identity; a stopping or freezing cell keeps its row but needs no second request.
  const canInterrupt = (task: BackgroundTask) => connected && (task.kind !== "kernel" || (task.status === "running" && !pending.has(cellStopKey(task))));
  const first = tasks[0];
  if (!first) return null;
  const elapsed = (task: BackgroundTask) => taskElapsed(task, now);
  return <section id="background-tasks" className="pi-todo pi-background-tasks" data-open={open ? "true" : undefined} data-count={tasks.length} aria-label={t("backgroundTasks.dock.label")}>
    {open && <ol id="background-task-list" className="pi-todo-list">
      {tasks.map((task) => <BackgroundTaskRow key={`${task.kind}:${task.key}`} task={task} elapsed={elapsed(task)}
        canView={!task.waitingForAsk || Boolean(askId(task))} canInterrupt={canInterrupt(task)}
        onView={(event) => view(event, task)} onInterrupt={() => interrupt(task)} />)}
    </ol>}
    <button id="background-tasks-toggle" type="button" className="pi-todo-head" aria-expanded={open} aria-controls={open ? "background-task-list" : undefined} onClick={toggle}>
      <span className="pi-todo-count">{t("backgroundTasks.dock.prefix")}<b>{tasks.length}</b>{waiting ? t("backgroundTasks.dock.waiting", { count: waiting }) : !phone && t("backgroundTasks.dock.running", { count: tasks.length })}</span>
      {!open && <>
        <span aria-hidden="true">{t("backgroundTasks.dock.firstSeparator")}</span>
        <span className="pi-background-task-name" title={first.displayName}>{first.displayName}</span>
        <span aria-hidden="true">{t("backgroundTasks.dock.secondSeparator")}</span>
        <span className="pi-background-task-time" data-elapsed-ms={elapsed(first)}>{formatElapsed(elapsed(first))}</span>
      </>}
      <IconChevronUp className="pi-todo-caret" size={15} stroke={1.8} aria-hidden="true" />
    </button>
  </section>;
}
