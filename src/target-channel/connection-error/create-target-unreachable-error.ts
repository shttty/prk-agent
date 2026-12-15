import type { WireReason } from "../../gateway/wire/wire-reason.ts";

/** A connection failure, not a target-side kernel/scope prerequisite failure. */
export class TargetUnreachableError extends Error {
  readonly code = "TARGET_UNREACHABLE";
  readonly details: { reason: Extract<WireReason, "target-unreachable" | "target-unreachable-host">; category: Extract<WireReason, "connection" | "deployment" | "timeout">; target: string; host?: string };
  constructor(target: string, url?: string, cause?: unknown) {
    const endpoint = url === undefined ? undefined : new URL(url);
    const host = endpoint ? `${endpoint.hostname}:${endpoint.port || (endpoint.protocol === "https:" ? "443" : "80")}` : undefined;
    super(`Target unreachable: ${target}${host ? ` (${host})` : ""}.`, { cause });
    this.name = "TargetUnreachableError";
    const reason = typeof cause === "object" && cause !== null && "reason" in cause ? cause.reason : undefined;
    this.details = { target, host, reason: host ? "target-unreachable-host" : "target-unreachable", category: reason === "deployment" || reason === "timeout" ? reason : "connection" };
  }
}
