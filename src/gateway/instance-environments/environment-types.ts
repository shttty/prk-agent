import type { AssetProgress } from "../../target-channel/lease/lease-types.ts";
import type { DelegationPolicy } from "../../config/session/delegation-levels.ts";
import type { EntryChangedEvent } from "../../../shared/entry-bindings/entry-types.ts";
import type { SessionLifecycleEvent } from "../../sessions/collection/collection-types.ts";
import type { ProjectChangedEvent, ProjectRemovedEvent } from "../projects/project-types.ts";

export interface TargetEnvironmentSnapshot {
  target: string;
  streamId: string;
  revision: number;
  status: "idle" | "checking" | "transferring" | "ready" | "failed";
  transferredBytes: number;
  totalBytes: number;
  percent: number;
  bytesPerSecond: number;
  error?: { code: string; message: string; details?: Record<string, unknown> };
}
export interface EnvironmentRecord {
  snapshot: TargetEnvironmentSnapshot;
  pending?: Promise<void>;
  progressListeners?: Set<(progress: AssetProgress) => void>;
  abort: AbortController;
}
export interface TargetEnvironmentEvent {
  type: "target_environment_changed";
  target: string;
  timestamp: string;
  details: { environment: TargetEnvironmentSnapshot };
  sessionId?: never;
}
export interface DerivationSettingsChangedEvent {
  type: "derivation_settings_changed";
  timestamp: string;
  details: { delegationPolicies: Readonly<Record<string, DelegationPolicy>> };
  sessionId?: never;
}
export interface ModelCatalogChangedEvent {
  type: "model_catalog_changed";
  timestamp: string;
  details: Record<string, never>;
  sessionId?: never;
}
export type GatewayCollectionEvent = SessionLifecycleEvent | TargetEnvironmentEvent | EntryChangedEvent | DerivationSettingsChangedEvent | ModelCatalogChangedEvent | ProjectChangedEvent | ProjectRemovedEvent;
