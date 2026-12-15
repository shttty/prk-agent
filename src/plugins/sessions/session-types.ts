import type { KernelSnapshot } from "../../kernel/kernel-types.ts";
import type { Static } from "typebox";
import type { MessagingSchemas } from "./tools/create-messaging-tools.ts";
import type { LimitsOptions } from "../../config/limits/limits-options.ts";
import type { DelegationLevel } from "../../config/session/delegation-levels.ts";
import type { DEFAULT_DERIVED_SCHEMAS } from "./default-schema.ts";

export interface DerivedSessionSchemas {
  readonly limits: LimitsOptions;
  readonly identity: typeof DEFAULT_DERIVED_SCHEMAS.identity;
  readonly resultSchema: typeof DEFAULT_DERIVED_SCHEMAS.resultSchema;
  readonly infoSchema: typeof DEFAULT_DERIVED_SCHEMAS.infoSchema;
  readonly spawnSchema: typeof DEFAULT_DERIVED_SCHEMAS.spawnSchema;
  readonly spawnResultSchema: typeof DEFAULT_DERIVED_SCHEMAS.spawnResultSchema;
  readonly receiptSchema: typeof DEFAULT_DERIVED_SCHEMAS.receiptSchema;
}
export type DerivedSessionInfo = Static<DerivedSessionSchemas["infoSchema"]>;
export type SpawnSessionRequest = Static<DerivedSessionSchemas["spawnSchema"]>;
export type SpawnTaskRequest = SpawnSessionRequest["tasks"][number];

export interface SessionIdentity {
  readonly depth: number;
  readonly parentLabel: string;
  readonly isolated?: boolean;
  readonly cwd?: string;
  readonly repoRoot?: string;
  readonly delegation?: DelegationLevel;
}

export interface SpawnableRole {
  readonly name: string;
  readonly description?: string;
}

export interface AgentPeer {
  readonly sessionId: string;
  readonly label?: string;
  readonly state: string;
  readonly owner?: string | null;
  readonly createdBy?: string;
  readonly pendingOwner?: string;
  readonly main?: boolean;
  readonly projectId?: string;
  readonly derivation?: DerivedSessionInfo;
}

export type PeerRosterRow = Pick<AgentPeer, "sessionId" | "label" | "state"> & { readonly role?: string };

export interface SessionListRequest extends Readonly<Static<MessagingSchemas["list"]>> {}
export interface SessionListRow extends Readonly<Static<MessagingSchemas["row"]>> {}
export interface SessionObservation extends Readonly<Static<MessagingSchemas["observation"]>> {
  readonly kernel?: Pick<KernelSnapshot, "state" | "kernelId">;
}
export interface SessionSendRequest extends Readonly<Static<MessagingSchemas["send"]>> {}
