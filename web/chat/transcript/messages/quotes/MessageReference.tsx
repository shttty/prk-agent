import { useContext } from "react";
import { Badge, Group, Text, UnstyledButton } from "@mantine/core";
import { IconArrowBackUp, IconQuote } from "@tabler/icons-react";
import { useReferenceLabel } from "../../../references/use-reference-label.ts";
import type { Reference } from "../../../conversation/conversation-types.ts";
import { PresentationContext } from "../../presentation-context.ts";
import { TurnContext } from "../../turns/turn-context.ts";
import { useWorkbench } from "../../../../workbench/subscription/use-workbench.ts";
import { unsettledQuotes } from "../../../composer/unsettled-quotes.ts";

export function MessageReference({ reference }: { reference: Reference }) {
  const { sessionId, entryId, text, name, type, path } = reference;
  const view = useContext(PresentationContext);
  const label = useReferenceLabel(reference);
  const custom = useContext(TurnContext)?.metadata.custom;
  const local = useWorkbench(state => custom?.sendState ? state.session.localMessages : undefined);
  // The projected quote offsets differ from the draft's. The request's quote order stays the same.
  const index = local && text ? custom?.references?.findIndex((item) => item.offset === reference.offset) : undefined;
  const number = local && index !== undefined ? unsettledQuotes(local).filter((item) => item.requestId === custom?.requestId)[index]?.number : undefined;
  if (type === "target-file") return <Badge variant="outline" tt="none" title={path}>@{name || path}</Badge>;
  const linked = Boolean(sessionId && (entryId || type === "session"));
  return <UnstyledButton className={text ? "pi-sent-reference" : "pi-task-object"} type="button" data-kind={type} data-action={linked ? "jump-reference" : undefined}
    disabled={!linked} title={text || label} onClick={() => {
      if (view && sessionId) void view.revealSource(sessionId, entryId, reference);
    }}>
    <Group component="span" align="flex-start" wrap="nowrap" gap={6}>
      {number && <span className="pi-source-number" data-quote-number={number} />}
      {linked ? <IconArrowBackUp size={16} /> : <IconQuote size={16} />}
      <Text component="span" inherit>{text || label}</Text>
    </Group>
  </UnstyledButton>;
}
