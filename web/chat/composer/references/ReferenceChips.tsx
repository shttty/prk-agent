import { ActionIcon, Badge, Group } from "@mantine/core";
import { IconX } from "@tabler/icons-react";
import type { StoredReference } from "../../../workbench/session-storage/session-storage-types.ts";

type ReferenceChipsProps = { references: StoredReference[]; onRemove: (index: number) => void; onReplace: (reference: StoredReference, index: number) => void };

export function ReferenceChips({ references, onRemove, onReplace }: ReferenceChipsProps) {
  if (!references.length) return null;
  return <Group className="pi-reference-list" gap={4}>{references.map((reference, index) => {
    const session = reference.type === "session";
    const label = reference.name || reference.path || reference.text?.slice(0, 32) || reference.sessionId || reference.type;
    return <Badge key={`${reference.type}-${index}`} variant="light" data-kind={reference.type} title={[reference.target, reference.sessionId, label].filter(Boolean).join(" · ")} rightSection={<Group gap={0}>
      {!session && <ActionIcon size="xs" variant="subtle" onClick={() => onReplace(reference, index)} aria-label={`替换引用 ${label}`} title="替换引用">替</ActionIcon>}
      <ActionIcon size="xs" variant="subtle" data-action="remove-reference" onClick={() => onRemove(index)} aria-label={`移除引用 ${label}`} title="移除引用"><IconX size={11} /></ActionIcon>
    </Group>}>{session ? "会话" : reference.source || "引用"}: {label}</Badge>;
  })}</Group>;
}
