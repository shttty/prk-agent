import { useTranslation } from "react-i18next";
import type { ReactNode, Ref } from "react";
import { Button } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { IconArrowDown } from "@tabler/icons-react";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import { ExtensionUI } from "../extension-ui/ExtensionUI.tsx";
import { PendingQueue } from "./PendingQueue.tsx";

type ComposerFeedbackProps = {
  ref: Ref<HTMLDivElement>;
  actions: ChatActions;
  archived: boolean;
  showJump: boolean;
  newMessages: boolean;
  onJump: () => void;
  children: ReactNode;
};

export function ComposerFeedback({ ref, actions, archived, showJump, newMessages, onJump, children }: ComposerFeedbackProps) {
  const { t } = useTranslation();
  const phone = useMediaQuery("(max-width: 700px)", false, { getInitialValueInEffect: false });
  return <>
    <div ref={ref} className="pi-composer-overlays">
      {/* ThreadPrimitive.ScrollToBottom misses downward and restored scrolls; use the transcript's jump action. */}
      <Button id="new-messages" hidden={!showJump} data-kind={newMessages ? "new" : "away"}
        aria-label={newMessages ? t("composer.feedback.newLabel") : t("composer.feedback.bottom")} className="pi-new-messages" size="compact-sm" variant="default"
        leftSection={<IconArrowDown size={19} stroke={2.6} />} onClick={onJump}>
        {newMessages ? phone ? t("composer.feedback.short") : t("composer.feedback.newText") : null}
      </Button>
      {!archived && children}
    </div>
    {!archived && <><PendingQueue actions={actions} /><ExtensionUI actions={actions} /></>}
  </>;
}
