import { useContext } from "react";
import { Badge, Group, Text, UnstyledButton } from "@mantine/core";
import { IconArrowBackUp, IconQuote } from "@tabler/icons-react";
import { useReferenceLabel } from "../../../references/use-reference-label.ts";
import type { Reference } from "../../../conversation/conversation-types.ts";
import { PresentationContext } from "../../presentation-context.ts";

export function MessageReference({ reference }: { reference: Reference }) {
  const { sessionId, entryId, text, name, type, path } = reference;
  const view = useContext(PresentationContext);
  const label = useReferenceLabel(reference);
  if (type === "target-file") return <Badge variant="outline" tt="none" title={path}>@{name || path}</Badge>;
  const linked = Boolean(sessionId && (entryId || type === "session"));
  return <UnstyledButton className={text ? "pi-sent-reference" : "pi-task-object"} type="button" data-kind={type} data-action={linked ? "jump-reference" : undefined}
    disabled={!linked} title={text || label} onClick={() => {
      if (view && sessionId) void view.revealSource(sessionId, entryId);
    }}>
    <Group component="span" align="flex-start" wrap="nowrap" gap={6}>
      {linked ? <IconArrowBackUp size={16} /> : <IconQuote size={16} />}
      <Text component="span" inherit>{text || label}</Text>
    </Group>
  </UnstyledButton>;
}
