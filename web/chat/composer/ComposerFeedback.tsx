import { useTranslation } from "react-i18next";
import "./phone-activity.css";
import { useLayoutEffect, useMemo, useState } from "react";
import type { ReactNode, Ref } from "react";
import { Button, Group } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { IconArrowDown } from "@tabler/icons-react";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import { ExtensionUI } from "../extension-ui/ExtensionUI.tsx";
import { ChildActivity } from "./ChildActivity.tsx";
import { useBusy } from "./use-busy.ts";
import { PendingQueue } from "./PendingQueue.tsx";
import { PhoneActivityContext, type PhonePanel } from "./phone-activity-context.ts";

type ComposerFeedbackProps = {
  ref: Ref<HTMLDivElement>;
  actions: ChatActions;
  sessionId: string | undefined;
  archived: boolean;
  showJump: boolean;
  newMessages: boolean;
  onJump: () => void;
  children: ReactNode;
};

export function ComposerFeedback({ ref, actions, sessionId, archived, showJump, newMessages, onJump, children }: ComposerFeedbackProps) {
  const { t } = useTranslation();
  const phone = useMediaQuery("(max-width: 700px)", false, { getInitialValueInEffect: false });
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  // Until the first choice, honor the session's saved background-task disclosure.
  const [panel, select] = useState<PhonePanel>();
  useLayoutEffect(() => select(undefined), [sessionId, phone]);
  const activity = useMemo(() => phone ? { target, panel, select } : null, [phone, target, panel]);
  const { busy } = useBusy();
  const tasks = !archived && children;
  const childActivity = !archived && busy && <ChildActivity actions={actions} band />;
  // ThreadPrimitive.ScrollToBottom misses downward and restored scrolls; use the transcript's jump action.
  const jump = <Button id="new-messages" hidden={!showJump} data-kind={newMessages ? "new" : "away"}
    aria-label={newMessages ? t("composer.feedback.newLabel") : t("composer.feedback.bottom")} className="pi-new-messages" size="compact-sm" variant="default"
    leftSection={<IconArrowDown size={19} stroke={2.6} />} onClick={() => { if (phone) select(null); onJump(); }}>
    {newMessages ? phone ? t("composer.feedback.short") : t("composer.feedback.newText") : null}
  </Button>;
  return <PhoneActivityContext.Provider value={activity}>
    <div ref={ref} className="pi-composer-overlays">
      {phone ? <Group className="pi-phone-activity pi-todo" gap={0}>
        {tasks}
        <div className="pi-phone-todo" ref={setTarget} />
        {childActivity}
        {jump}
      </Group> : <>{jump}{tasks}{childActivity}</>}
    </div>
    {!archived && <><PendingQueue actions={actions} /><ExtensionUI actions={actions} /></>}
  </PhoneActivityContext.Provider>;
}
