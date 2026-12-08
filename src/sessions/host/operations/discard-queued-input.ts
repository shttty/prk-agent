import type { HostContext, Operation } from "../host-types.ts";
import { clearQueue } from "./clear-sdk-queue.ts";

export function discardQueued(ctx: HostContext, operation?: Operation): readonly string[] {
  const messages = clearQueue(ctx);
  if (operation) operation.returnedMessages.push(...messages);
  return messages;
}
