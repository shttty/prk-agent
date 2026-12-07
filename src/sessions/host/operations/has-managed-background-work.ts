import type { SessionHostOptions } from "../host-types.ts";

export function hasManagedBackgroundWork({ kernel, terminals, activeChildren }: Pick<SessionHostOptions, "kernel" | "terminals" | "activeChildren">): boolean {
  return (kernel?.getSnapshot().activeCells.length ?? 0) > 0
    || Boolean(terminals?.getSnapshot().some((terminal) => terminal.owner === "model" && Boolean(terminal.runningCommand)))
    || activeChildren?.get() === true;
}
