import type { methods } from "./method-parameters/method-constants.ts";
import type { NativeCode } from "./native-code.ts";

/**
 * Every session-scoped method carries an explicit routing identity. The Gateway
 * owns the whole managed collection; there is no implicit "current" session.
 */
/** Explicit input may create a new empty REPL; it never adopts or replays old execution. */
export type RecoveryMode = "new" | "auto";
export type { SessionManagementRequest } from "../../sessions/derivation/derivation-types.ts";
export type SendMode = "auto" | "plain";
export type WireReference = { readonly offset?: number } & ({
  readonly type: "session";
  readonly source: "user";
  readonly sessionId: string;
  readonly name?: string;
} | {
  readonly type: "target-file";
  readonly source: "session-target";
  readonly target: string;
  readonly sessionId: string;
  readonly path: string;
  readonly name?: string;
} | {
  readonly type: "browser-upload";
  readonly source: "browser";
  readonly path: string;
} | {
  readonly type: "message";
  readonly source: "user";
  readonly text: string;
  readonly name?: string;
  readonly sessionId?: string;
  readonly entryId?: string;
});
export interface ExtendedSendRequest {
  readonly sessionId: string;
  readonly requestId: string;
  readonly message: string;
  readonly queue?: "steer" | "followUp";
  readonly mode?: SendMode;
  readonly source?: "web";
  readonly references?: readonly WireReference[];
}
export interface TriggerRequest {
  readonly sessionId: string;
  readonly source: string;
  readonly event: string;
  readonly message: string;
  readonly wake?: boolean;
}
export interface NativeActionRequest {
  readonly sessionId: string;
  readonly requestId: string;
  readonly action: string;
  readonly args?: Record<string, unknown>;
}
export interface NativeActionResult {
  readonly requestId: string;
  readonly action: string;
  readonly command?: string;
  readonly status: "running" | "completed" | "failed" | "cancelled" | "unavailable" | "unknown";
  readonly message: string;
  readonly code?: NativeCode;
  readonly params?: WireParams;
  readonly data?: unknown;
}
/** Values for a result or availability code; user-facing text is rendered by the client. */
export type WireParams = Readonly<Record<string, string | number>>;
export type Method = typeof methods[number];
export interface Request { v: 1; id: number; method: Method; params: Record<string, unknown> }
export type Response = { v: 1; id: number | null; ok: true; result: unknown }
  | { v: 1; id: number | null; ok: false; error: { code: string; message: string; details?: Record<string, unknown> } };
