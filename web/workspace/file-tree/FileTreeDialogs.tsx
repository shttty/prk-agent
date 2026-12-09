import { Button, Group, Modal, Text } from "@mantine/core";
import { baseName } from "../file-paths/base-name.ts";
import { isDir } from "../file-paths/is-dir.ts";
import type { Clashes, Removing } from "./tree-types.ts";

type FileTreeDialogsProps = {
  removing: Removing | null; removingDirty: boolean; cancelRemove: () => void; confirmRemove: () => void;
  clashes: Clashes | null; skipClashes: () => void; overwrite: () => void;
};

export function FileTreeDialogs({ removing, removingDirty, cancelRemove, confirmRemove, clashes, skipClashes, overwrite }: FileTreeDialogsProps) {
  return <>
    <Modal opened={Boolean(removing)} onClose={cancelRemove} title={removing ? `删除 ${removing.name}？` : ""} size="sm" centered>
      {removing && isDir(removing) ? <Text size="sm">将删除该目录及其全部内容，不可恢复。</Text> : null}
      {removingDirty ? <Text size="sm" mt={removing && isDir(removing) ? "xs" : undefined}>有未保存的修改。</Text> : null}
      <Group justify="flex-end" gap="xs" mt="md">
        <Button variant="default" onClick={cancelRemove}>取消</Button>
        <Button id="confirm-file-delete" color="red" onClick={confirmRemove}>删除</Button>
      </Group>
    </Modal>
    <Modal opened={Boolean(clashes)} onClose={skipClashes} title="已有同名文件" size="sm" centered>
      <Text size="sm">{clashes?.items.map((item) => baseName(item.path)).join("、")}</Text>
      <Group justify="flex-end" gap="xs" mt="md">
        <Button variant="default" onClick={skipClashes}>跳过</Button>
        <Button id="confirm-file-overwrite" color="red" onClick={overwrite}>覆盖</Button>
      </Group>
    </Modal>
  </>;
}
