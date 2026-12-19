import { useTranslation } from "react-i18next";
import "./commands/commands.css";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import { Stack } from "@mantine/core";
import { Text } from "@mantine/core";
import { Group } from "@mantine/core";
import { Button } from "@mantine/core";
import type { ComposerCommand } from "./composer-types.ts";
import { commandLabel } from "./commands/command-label.ts";
type CommandHelpModalProps = { command: ComposerCommand | null; onClose: () => void; onUse: (command: ComposerCommand) => void };

export function CommandHelpModal({ command, onClose, onUse }: CommandHelpModalProps) {
  const { t } = useTranslation();
  const help = command?.help;
  const label = command ? commandLabel(command) : "";
  return (
    <Modal opened={Boolean(help)} onClose={onClose} title={<span className="pi-help-title">{label}</span>} centered size="lg" classNames={{ content: "pi-help-modal", body: "pi-help-body" }} closeButtonProps={{ "aria-label": t("composer.help.closeLabel") }}>
      {help ? <Stack gap="md">
        {command?.summary ? <Text className="pi-help-summary">{command.summary}</Text> : null}
        {help.usage.length ? <div><Text className="pi-help-heading">{t("composer.help.usage")}</Text>{help.usage.map((line) => <code key={line} className="pi-help-usage">{line}</code>)}</div> : null}
        {help.body.length ? <div>{help.body.map((line) => <Text key={line} className="pi-help-text">{line}</Text>)}</div> : null}
        {help.notes.length ? <div><Text className="pi-help-heading">{t("composer.help.notes")}</Text><ul className="pi-help-notes">{help.notes.map((line) => <li key={line}>{line}</li>)}</ul></div> : null}
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose}>{t("composer.help.close")}</Button>
          <Button onClick={() => command && onUse(command)}>{t("composer.help.fill", { label })}</Button>
        </Group>
      </Stack> : null}
    </Modal>
  );
}
