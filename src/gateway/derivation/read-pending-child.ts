import type { SessionManager } from "@earendil-works/pi-coding-agent";
import type { DerivedSessionInfo } from "../../plugins/sessions/session-types.ts";
import { DERIVED_SESSION_TYPE } from "../../plugins/sessions/derivation-protocol.ts";
import type { ManagedSessionSnapshot } from "../../sessions/collection/collection-types.ts";
import { readLastReply } from "../../sessions/derivation/lifecycle/read-last-reply.ts";

type ChildSnapshot = Pick<ManagedSessionSnapshot, "sessionId" | "label" | "state" | "stopped" | "blocked"> & {
  kernel?: Pick<NonNullable<ManagedSessionSnapshot["kernel"]>, "state">;
};

export function readPendingChild(snapshot: ChildSnapshot, derived: DerivedSessionInfo, manager: SessionManager) {
  const reason = snapshot.stopped ? "stopped" : snapshot.blocked ? "blocked"
    : snapshot.kernel?.state === "failed" || snapshot.kernel?.state === "unavailable" ? "kernel_exited"
    : snapshot.state === "unavailable" || snapshot.state === "closed" ? snapshot.state : undefined;
  if (!reason && snapshot.state !== "idle" && snapshot.state !== "sleeping") return;
  const branch = manager.getBranch();
  if (!reason) {
    if (!derived.result) {
      if (!branch.some((entry) => entry.type === "message" && (entry.message.role === "assistant" || entry.message.role === "toolResult"))) return;
    } else {
      const lastResult = branch.findLastIndex((entry) => entry.type === "custom" && entry.customType === DERIVED_SESSION_TYPE
        && typeof entry.data === "object" && entry.data !== null && "sessionId" in entry.data && entry.data.sessionId === manager.getSessionId()
        && "result" in entry.data && entry.data.result);
      if (lastResult < 0 || !branch.slice(lastResult + 1).some((entry) => entry.type === "message" && entry.message.role === "assistant"
        && entry.message.content.some((part) => part.type === "toolCall" || (part.type === "text" && part.text.trim())))) return;
    }
  }
  const detail = readLastReply(branch).lastReply ?? derived.result?.summary;
  const chars = detail ? Array.from(detail.replace(/\s+/g, " ").trim()) : [];
  return {
    sessionId: snapshot.sessionId, ...(snapshot.label ? { sessionName: snapshot.label } : {}), state: snapshot.state, reason: reason ?? "idle_without_result",
    hasResult: derived.result !== undefined,
    ...(chars.length ? { summary: chars.length > 240 ? `${chars.slice(0, 239).join("")}…` : chars.join("") } : {}),
  };
}
