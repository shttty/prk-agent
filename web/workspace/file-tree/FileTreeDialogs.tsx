import { useTranslation } from "react-i18next";
import { Button, Group, Text } from "@mantine/core";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import { baseName } from "../file-paths/base-name.ts";
import { isDir } from "../file-paths/is-dir.ts";
import type { Clashes, Removing } from "./tree-types.ts";

type FileTreeDialogsProps = {
  removing: Removing | null; removingDirty: boolean; cancelRemove: () => void; confirmRemove: () => void;
  clashes: Clashes | null; skipClashes: () => void; overwrite: () => void;
};

export function FileTreeDialogs({ removing, removingDirty, cancelRemove, confirmRemove, clashes, skipClashes, overwrite }: FileTreeDialogsProps) {
  const { t } = useTranslation();
  return <>
    <Modal opened={Boolean(removing)} onClose={cancelRemove} title={removing ? t("fileTree.dialog.removeTitle", { name: removing.name }) : ""} size="sm" centered>
      {removing && isDir(removing) ? <Text size="sm">{t("fileTree.dialog.recursive")}</Text> : null}
      {removingDirty ? <Text size="sm" mt={removing && isDir(removing) ? "xs" : undefined}>{t("fileTree.dialog.dirty")}</Text> : null}
      <Group justify="flex-end" gap="xs" mt="md">
        <Button variant="default" onClick={cancelRemove}>{t("fileTree.dialog.cancel")}</Button>
        <Button id="confirm-file-delete" color="red" onClick={confirmRemove}>{t("fileTree.dialog.remove")}</Button>
      </Group>
    </Modal>
    <Modal opened={Boolean(clashes)} onClose={skipClashes} title={t("fileTree.dialog.clash")} size="sm" centered>
      <Text size="sm">{clashes?.items.map((item) => baseName(item.path)).join(t("fileTree.dialog.separator"))}</Text>
      <Group justify="flex-end" gap="xs" mt="md">
        <Button variant="default" onClick={skipClashes}>{t("fileTree.dialog.skip")}</Button>
        <Button id="confirm-file-overwrite" color="red" onClick={overwrite}>{t("fileTree.dialog.overwrite")}</Button>
      </Group>
    </Modal>
  </>;
}
