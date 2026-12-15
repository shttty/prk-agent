import type { WireError } from "../../../gateway/wire/create-error.ts";

export type OperationKind = "compact";
export type OperationCompletionStatus = "completed" | "failed" | "cancelled" | "unknown";

export interface OperationCompletion {
  readonly operationId: string;
  readonly kind?: OperationKind;
  readonly status: OperationCompletionStatus;
  readonly requestIds: readonly string[];
  readonly error?: Pick<WireError, "code" | "message" | "details">;
  readonly resultSubmitted?: boolean;
  readonly returnedMessages?: readonly string[];
}

export type OperationInterruption = { reason?: string; initiatorSessionId?: string };
export type OperationSettlement = { completion: OperationCompletion; interruption: OperationInterruption; notificationOnly?: boolean };
export type OperationCompletionObserver = (completion: OperationCompletion, interruption: OperationInterruption) => void;
export type SessionIdleObserver = (previousState: "running" | "background", settlement?: OperationSettlement | "notification") => void;

export interface HostOperationSnapshot {
  readonly operationId: string;
  readonly kind?: OperationKind;
  /** Start of this admitted run, epoch milliseconds; queued inputs share it. */
  readonly startedAt: number;
  readonly state: "accepted" | "running" | "cancel_requested";
  readonly requestIds: readonly string[];
}

export type Operation = {
  id: string;
  kind?: OperationKind;
  startedAt: number;
  messageCount: number;
  requestIds: Set<string>;
  completion: PromiseWithResolvers<OperationCompletion>;
  pending: number;
  cancelled: boolean;
  userCancelled?: boolean;
  peerStartId?: string;
  notificationOnly?: boolean;
  aborting?: Promise<void>;
  error?: string;
  aborted: boolean;
  pythonStarted: boolean;
  resultSubmitted?: boolean;
  unknown: boolean;
  cancelReason?: string;
  cancelInitiatorSessionId?: string;
  returnedMessages: string[];
};
