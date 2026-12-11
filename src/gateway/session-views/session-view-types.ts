import type { DelegationPolicy } from "../../config/session/delegation-levels.ts";
import type { EntryRecord } from "../../../shared/entry-bindings/entry-types.ts";
import type { ManagedSessionSnapshot } from "../../sessions/collection/collection-types.ts";
import type { PublicExecutionTarget } from "../instances/instance-types.ts";
import type { ArchiveGroup } from "../archives/archive-types.ts";
import type { ProjectSnapshot } from "../projects/project-types.ts";
import type { SessionHostSnapshot } from "../../sessions/host/host-types.ts";
import type { SessionReadIssue } from "../../sessions/history/history-types.ts";

export type SessionSnapshot = ManagedSessionSnapshot;

export interface WorkbenchSnapshot {
  readonly delegationPolicies: Readonly<Record<string, DelegationPolicy>>;
  readonly targets: readonly PublicExecutionTarget[];
  readonly sessions: readonly SessionSnapshot[];
  readonly projects: readonly ProjectSnapshot[];
  /** Archive: each group is one archiving (root plus the children archived with it). */
  readonly archive: readonly ArchiveGroup[];
  readonly entries: readonly EntryRecord[];
  readonly unreadableSessions: readonly SessionReadIssue[];
}

export interface RecoverSessionRequest {
  /** Explicit new input may create an empty REPL; old execution is never replayed. */
  readonly mode: "new" | "auto";
  /** Forced move to a new execution environment (mode "new" only). */
  readonly target?: string;
  readonly cwd?: string;
}

export interface CreatedSession {
  readonly session: SessionSnapshot;
  readonly snapshot: SessionHostSnapshot;
}
