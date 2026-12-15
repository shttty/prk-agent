import type { StoreContext } from "../store-context-types.ts";
import { startConnectionGrace } from "./start-connection-grace.ts";

/** A retrying stream dropped: its banner waits for the grace window. While hidden, the return to the foreground starts it. */
export function deferConnectionBanner(ctx: StoreContext): void {
  if (ctx.connectionGraceTimer !== undefined || globalThis.document?.visibilityState === "hidden") return;
  startConnectionGrace(ctx);
}
