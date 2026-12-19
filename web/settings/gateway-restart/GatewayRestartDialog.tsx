import { useTranslation } from "react-i18next";
import type { useGatewayRestart } from "./use-gateway-restart.ts";
import { Button } from "@mantine/core";
import { Text } from "@mantine/core";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import { Stack } from "@mantine/core";
import { Group } from "@mantine/core";
/** Confirmation for `useGatewayRestart`; content renders only while open, so every entry can mount its own copy. */
export function GatewayRestartDialog({ restart }: { restart: ReturnType<typeof useGatewayRestart> }) {
  const { t } = useTranslation();
  const { confirming, setConfirming } = restart;
  return <Modal id="gateway-restart-dialog" opened={confirming} onClose={() => setConfirming(false)} title={t("gatewayRestart.dialog.title")} centered size="sm">
    <Stack gap="md">
      <Stack gap={4}>
        <Text size="sm">{t("gatewayRestart.dialog.interrupted")}</Text>
        <Text size="sm">{t("gatewayRestart.dialog.shutdown")}</Text>
        <Text size="sm">{t("gatewayRestart.dialog.reconnect")}</Text>
      </Stack>
      <Group justify="flex-end">
        <Button id="gateway-restart-cancel" variant="default" onClick={() => setConfirming(false)}>{t("gatewayRestart.dialog.cancel")}</Button>
        <Button id="gateway-restart-confirm" color="red" onClick={() => void restart.restart()}>{t("gatewayRestart.dialog.confirm")}</Button>
      </Group>
    </Stack>
  </Modal>;
}
