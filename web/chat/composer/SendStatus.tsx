import { useTranslation } from "react-i18next";
import "./send/send.css";
import { memo } from "react";
import { Text } from "@mantine/core";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";

export const SendStatus = memo(function SendStatus() {
  const { t } = useTranslation();
  const restored = useWorkbench((state) => state.session.restoredDraft);
  if (!restored) return null;
  return <Text id="restored-draft-status" data-count={restored.count} data-reason="stopped" className="pi-send-status" size="xs" role="status">{t("composer.draft.restored", { count: restored.count })}</Text>;
});
