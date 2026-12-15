import type { ReadToolRequest, ToolObservation } from "./tool-observation-types.ts";
import type { JsonValue } from "@earendil-works/pi-ai";
import type { Static } from "typebox";
import type { DelegationLevel, DelegationPolicy } from "../../config/session/delegation-levels.ts";
import type { SubscriptionEvent, SubscriptionRequest } from "./subscription-schema.ts";
import type { SessionState } from "../../sessions/collection/collection-types.ts";
import type { SessionAttention } from "../../sessions/host/attention/read-attention.ts";
import type { SessionOptions } from "../../config/session/session-options.ts";
import type { PeerReceipt } from "../../sessions/host/host-types.ts";
import type { DerivedSessionInfo, DerivedSessionSchemas, PeerRosterRow, SessionIdentity, SessionListRequest, SessionListRow, SessionObservation, SessionSendRequest, SpawnableRole, SpawnSessionRequest } from "./session-types.ts";
import type { WorkbenchAdmin } from "./workbench/admin-types.ts";

/** Bound to one Gateway session; the plugin never owns history, control or delivery state. */
export interface SessionsGateway {
  readonly schemas: DerivedSessionSchemas;
  readonly workbenchAdmin?: WorkbenchAdmin;
  readonly sessionOptions: Pick<SessionOptions, "maxMessageChars" | "expectReplyForNewMessages" | "expectReplyForReplies">;
  spaceStatus(target?: string): Promise<JsonValue>;
  spawn(request: SpawnSessionRequest): Promise<Static<DerivedSessionSchemas["spawnResultSchema"]>>;
  submit(summary: string, artifacts: string[], output?: unknown): Promise<{ resultId: string; phase: "working" | "submitted" | "delivered"; patch?: NonNullable<DerivedSessionInfo["result"]>["patch"] }>;
  destroy(child: string): Promise<unknown>;
  transfer(child: string, to: string): Promise<unknown>;
  accept(child: string): Promise<unknown>;
  setProject(session: string, project: string | null): unknown;
  readTool(request: ReadToolRequest): ToolObservation;
  readPeerRoster(): readonly PeerRosterRow[] | undefined;
  list(request?: SessionListRequest): Promise<readonly SessionListRow[] | SessionObservation>;
  send(request: SessionSendRequest): Promise<PeerReceipt & { id: string; to: string; expectReply: boolean }>;
  open(request: { project: string | null; label: string; message: string; subscribe?: boolean }): Promise<{ sessionId: string; sessionName?: string; subscribed?: true }>;
  subscribe(request: SubscriptionRequest):
    | { subscribed: true; target: string; sessionName?: string; events: readonly SubscriptionEvent[]; currentState: SessionState; attention: SessionAttention }
    | { unsubscribed: true; target: string; existed: boolean }
    | { subscriptions: readonly { target: string; sessionName?: string; events: readonly SubscriptionEvent[]; state: SessionState; attention: SessionAttention; createdAt: number }[] };
  isMain(): boolean;
  isUserSession(): boolean;
  entrySend(entry: string, text: string): { accepted: true };
  identity(): SessionIdentity | undefined;
  delegationSettings(): { readonly delegation: DelegationLevel; readonly delegationPolicies: Readonly<Record<string, DelegationPolicy>> };
  spawnableRoles(): readonly SpawnableRole[];
  mainInstructions?(): string | undefined;
}
