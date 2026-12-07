import type { SubscriptionEvent } from "../../plugins/sessions/subscription-schema.ts";
import type { SessionState } from "../../sessions/collection/collection-types.ts";
import type { KernelFailure } from "../../kernel/kernel-types.ts";

export type SubscriptionRecord = {
  readonly subscriber: string;
  readonly target: string;
  readonly events: readonly SubscriptionEvent[];
  readonly createdAt: number;
};

export type SubscriptionChange = { state: SessionState; previousState?: SessionState } & (
  | { event: "idle"; outcome: "completed" | "cancelled" | "unknown"; resultSubmitted?: false; reason?: "idle_without_result" }
  | { event: "blocked"; asking: boolean; waitSummary?: string }
  | { event: "stopped"; error?: string }
  | { event: "kernel_exited"; kernelId: string; kernelState: KernelFailure["state"]; reason: string }
  | { event: "closed" }
  | { event: "archived"; unsubscribed: true }
);

export type ObservedSubscriptionState = { state: SessionState; blocked: boolean; stopped: boolean };

export interface SessionSubscriptions {
  path: string;
  rows: readonly SubscriptionRecord[];
  observed: Map<string, ObservedSubscriptionState>;
  archiving: Set<string>;
}
