import type { Extension } from "@earendil-works/pi-coding-agent";
import type { InvocationContext } from "./invocation-types.ts";
import { wrap } from "./wrap-handler.ts";

export function handlers(ctx: InvocationContext, extension: Extension, projection: Extension): Extension["handlers"] {
  return new Map([...extension.handlers].map(([event, handlers]) => {
    // The runtime's synchronous final-message projection must run even when the provider signal just aborted.
    if (event === "message_end" && extension.path === "<inline:runtime>") return [event, handlers];
    return [event, handlers.map((handler) => wrap(ctx, projection, handler))];
  }));
}
