import type { WorkbenchState } from "../store-types.ts";

export function messageRoute({ session }: WorkbenchState) {
  const state = session.snapshot?.state;
  if (state === "closed" || state === "unavailable") return "restart";
  return session.connection === "connected" ? "connected" : "waiting";
}
