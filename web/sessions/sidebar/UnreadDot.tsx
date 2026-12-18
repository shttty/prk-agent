import { Badge } from "@mantine/core";
import { useTranslation } from "react-i18next";

export function UnreadDot() {
  const { t } = useTranslation();
  return <Badge component="span" circle size="7px" color="blue" flex="none" ml={6} data-unread="" role="img" aria-label={t("sidebar.rowState.done")} />;
}
