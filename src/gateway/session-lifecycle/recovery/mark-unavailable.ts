import type { WireReason } from "../../wire/wire-reason.ts";
import { WireError } from "../../wire/create-error.ts";
import type { HostContext } from "../../host/host-state.ts";
import type { SessionRecovery } from "../../../sessions/collection/collection-types.ts";
import { TargetUnreachableError } from "../../../target-channel/connection-error/create-target-unreachable-error.ts";

export function markUnavailable(ctx: HostContext, sessionId: string, message: string, error?: unknown, reason?: WireReason, detail?: string): SessionRecovery {
    const cause = error instanceof TargetUnreachableError || error instanceof WireError ? error : undefined;
    const failure = { code: cause?.code ?? "UNAVAILABLE", details: reason
      ? { reason, cause: detail === undefined ? undefined : { message: detail, details: cause?.details } }
      : cause?.details };
    const recovery: SessionRecovery = { status: "unavailable", message, ...failure };
    ctx.lifecycle.recoveryStates.set(sessionId, recovery);
    ctx.sessionHosts.hostBindings.get(sessionId)?.refresh(true);
    ctx.methods.publish("session_recovery_failed", ctx.methods.storedSession(sessionId));
    return recovery;
  }
