import { useTranslation } from "react-i18next";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import { Stack } from "@mantine/core";
import { Text } from "@mantine/core";
import type { UnreadableSession } from "../../workbench/payloads/payload-types.ts";
import { unreadableIdentity } from "./unreadable-identity.ts";
import "./unreadable.css";
/** Why one session cannot be read. Shows only the diagnosis (and the session file); it never opens the session and invents no identity. */
type UnreadableReasonProps = { issue: UnreadableSession | undefined; onClose: () => void };

export function UnreadableReason({ issue, onClose }: UnreadableReasonProps) {
  const { t } = useTranslation();
  return <Modal opened={Boolean(issue)} onClose={onClose} title={t("unreadable.unreadableReason.title")} centered size={460} closeButtonProps={{ id: "close-unreadable-session-reason", "aria-label": t("unreadable.unreadableReason.close") }}>
    {issue && <Stack id="unreadable-session-reason" data-session-file={issue.sessionFile} data-session-id={issue.sessionId || undefined} gap="xs">
      {unreadableIdentity(issue) && <Text fw={600} className="unreadable-reason-identity">{unreadableIdentity(issue)}</Text>}
      <Text size="sm" className="unreadable-reason-text">{issue.reason}</Text>
      {issue.sessionFile && <Text size="xs" c="dimmed" className="unreadable-reason-file">{issue.sessionFile}</Text>}
    </Stack>}
  </Modal>;
}
