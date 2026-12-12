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
  return <UnstyledButton className="pi-task-object" type="button" data-kind={type} data-action={linked ? "jump-reference" : undefined}
    disabled={!linked} title={text || label} onClick={() => {
      if (view && sessionId) void view.revealSource(sessionId, entryId);
    }}>
    <span className="pi-task-value">
      <Group component="span" wrap="nowrap" gap={4}>{linked ? <IconArrowBackUp size={15} /> : <IconQuote size={15} />}<Text component="span" inherit>{label}</Text></Group>
      {text && <span className="pi-quote-preview">{text}</span>}
    </span>
  </UnstyledButton>;
}
