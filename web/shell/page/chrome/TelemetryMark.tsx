import { Button } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";

export function TelemetryMark({ mobile = false }: { mobile?: boolean }) {
  const { t } = useTranslation();
  const telemetry = useWorkbench(state => state.telemetry);
  return telemetry && <Button id="mark-telemetry" variant="light" size="xs" px={8} h={mobile ? 34 : 26} flex="none"
    onClick={telemetry.mark}>{t("settings.telemetry.mark")}</Button>;
}
