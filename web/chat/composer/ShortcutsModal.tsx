import { useTranslation } from "react-i18next";
import "./commands/commands.css";
import { Fragment } from "react";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import { Kbd } from "@mantine/core";
import { SHORTCUTS } from "./commands/command-text.ts";
/** Small text-entry dialog; replaces window.prompt for labels and filters. */
export function ShortcutsModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal opened={opened} onClose={onClose} title={t("composer.shortcuts.title")} size={480} centered className="pi-help-modal" closeButtonProps={{ "aria-label": t("composer.shortcuts.close") }}>
      <dl className="pi-shortcuts">
        {SHORTCUTS.map(([keys, text]) => <Fragment key={keys}><dt><Kbd>{t(keys)}</Kbd></dt><dd>{t(text)}</dd></Fragment>)}
      </dl>
    </Modal>
  );
}
