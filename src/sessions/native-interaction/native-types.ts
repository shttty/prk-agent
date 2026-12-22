import type { AgentSession, SessionManager } from "@earendil-works/pi-coding-agent";
import type { saveModelDefault } from "../session-settings/save-model-default.ts";
import type { SessionHost, SubmitMessageRequest } from "../host/host-types.ts";
import type { ExtendedSendRequest, NativeActionRequest, NativeActionResult, WireParams } from "../../gateway/wire/wire-types.ts";
import type { NativeCode } from "../../gateway/wire/native-code.ts";
import type { LimitsOptions } from "../../config/limits/limits-options.ts";
import type { SessionOptions, ToolMode } from "../../config/session/session-options.ts";
import type { ReferencesOptions } from "../../config/references/references-options.ts";
import type { CapabilityCatalog, CapabilityChange } from "../../config/capabilities/capability-types.ts";
import type { DelegationLevel, DelegationPolicy } from "../../config/session/delegation-levels.ts";
import type { ModelProviderOwnership, ProviderPolicyError } from "../model-providers/provider-types.ts";

/** `reason` is English diagnostic text; clients render `code` and `params`. */
export interface NativeAvailability {
  readonly enabled: boolean;
  readonly reason?: string;
  readonly code?: NativeCode;
  readonly params?: WireParams;
}
export type NativeState = "idle" | "running" | "background" | "cancel_requested" | "sleeping" | "unavailable" | "closing" | "closed";
export interface NativeCandidate {
  readonly value: string;
  readonly label?: string;
  readonly description?: string;
  readonly available?: boolean;
  readonly reason?: string;
  readonly code?: NativeCode;
}
export interface NativeActionDescriptor extends NativeAvailability {
  readonly name: string;
  readonly effect: NativeCommand["effect"];
  readonly risk: NativeCommand["risk"];
}
export interface NativeInputPrefix {
  readonly prefix: "/" | "!" | "!!";
  readonly enabled: boolean;
  readonly kind: "native-command" | "shell" | "shell-detached";
  readonly reason?: string;
  readonly code?: NativeCode;
}
export interface NativeReferenceCandidate {
  readonly type: "target-file";
  readonly source: "session-target";
  readonly target: string;
  readonly sessionId: string;
  readonly path: string;
  readonly name: string;
  readonly label?: string;
  readonly selectable?: boolean;
  readonly navigable?: boolean;
}
export interface NativeTarget {
  readonly sessionId: string;
  readonly streamId: string;
  readonly target?: string;
  readonly state: NativeState;
  readonly readOnly: boolean;
  readonly session?: AgentSession;
  readonly modelProviders?: ModelProviderOwnership;
  readonly modelRuntime?: AgentSession["modelRuntime"];
  readonly onModelChange?: () => void;
  readonly host?: SessionHost;
  readonly manager: SessionManager;
  readonly referenceCandidates?: (path?: string) => Promise<{ readonly candidates: readonly NativeReferenceCandidate[]; readonly truncated: boolean }>;
  readonly readReference?: (path: string) => Promise<{ readonly path: string; readonly type: string; readonly content: string }>;
  readonly readSessionReference: (id: string) => { label: string; manager: SessionManager };
  readonly local?: boolean;
  readonly rename?: (label: string) => Promise<unknown>;
  readonly toolMode?: ToolMode;
  readonly setToolMode?: (mode: ToolMode) => void;
  readonly delegation?: DelegationLevel;
  readonly delegationScope?: DelegationPolicy["scope"];
  readonly delegationPolicies?: Readonly<Record<string, DelegationPolicy>>;
  readonly setDelegation?: (level: DelegationLevel) => void;
  readonly localTools?: boolean;
  readonly setLocalTools?: (enabled: boolean) => void;
  readonly requiresReload?: boolean;
  readonly capabilityCatalog?: () => CapabilityCatalog;
  readonly refreshRegistration?: () => Promise<void>;
  readonly setCapabilities?: (changes: readonly CapabilityChange[]) => void;
}

export interface NativeCommandArgument {
  readonly name: string;
  readonly description: string;
  readonly required?: boolean;
  readonly candidates?: readonly NativeCandidate[];
}
export interface NativeCommand {
  readonly name: string;
  readonly description: string;
  readonly source: "builtin" | "hidden" | "extension" | "skill" | "template";
  readonly hidden?: boolean;
  readonly arguments?: readonly NativeCommandArgument[];
  readonly availability: NativeAvailability;
  readonly effect: "read" | "context" | "model" | "session" | "external" | "presentation";
  readonly risk: "none" | "low" | "model" | "external" | "sensitive";
}
export interface NativeResource {
  readonly type: "extension" | "skill" | "template";
  readonly name: string;
  readonly source?: string;
  readonly providers?: string[];
  /** `PROVIDER_POLICY` for provider policy errors, otherwise the code of `reason`. */
  readonly code?: ProviderPolicyError["code"] | NativeCode;
  readonly params?: WireParams;
  readonly providerId?: string;
  readonly operation?: ProviderPolicyError["operation"];
  readonly loaded: boolean;
  readonly disabled?: boolean;
  readonly reason?: string;
}
export interface NativeCatalog {
  readonly version: 1;
  readonly target: {
    readonly sessionId: string;
    readonly state: NativeState;
    readonly readOnly: boolean;
    readonly target?: string;
    readonly local: boolean;
    readonly current?: { readonly model?: string; readonly thinkingLevel?: string; readonly scopedModels?: readonly string[]; readonly autoCompaction?: boolean; readonly autoRetry?: boolean; readonly toolMode?: ToolMode; readonly delegation?: DelegationLevel; readonly localTools: boolean; readonly requiresReload: boolean };
  };
  readonly commands: readonly NativeCommand[];
  readonly actions: readonly NativeActionDescriptor[];
  readonly inputPrefixes: readonly NativeInputPrefix[];
  readonly resources: readonly NativeResource[];
  readonly diagnostics: readonly string[];
  readonly references: {
    readonly targetFile: NativeAvailability & { readonly reason: string; readonly candidates: readonly NativeReferenceCandidate[] };
    readonly browserUpload: NativeAvailability;
  };
}
export type NativeInputAdmission = (deliver: (target: NativeTarget) => Promise<unknown>) => Promise<unknown>;

export interface NativeInteractionService {
  catalog(target: NativeTarget): NativeCatalog;
  action(target: NativeTarget, request: NativeActionRequest, persistModelDefaults: boolean): Promise<NativeActionResult>;
  send(target: NativeTarget, request: ExtendedSendRequest, admit?: NativeInputAdmission, onQueued?: SubmitMessageRequest["onQueued"]): Promise<unknown>;
}
export interface NativeInteractionOptions {
  readonly lifecycle?: (target: NativeTarget, action: "new" | "clone" | "fork", args?: Record<string, unknown>) => Promise<unknown>;
  readonly dispatchAction?: (request: NativeActionRequest) => Promise<NativeActionResult>;
  readonly saveModelDefault?: (choice: Parameters<typeof saveModelDefault>[1]) => Promise<void>;
  readonly saveSpeedDefault?: (level: SessionOptions["defaultSpeed"]) => Promise<void>;
  readonly limits?: LimitsOptions;
  readonly sessionOptions?: SessionOptions;
  readonly referencesOptions?: ReferencesOptions;
}
export type StaticCommand = Omit<NativeCommand, "availability">;

export interface NativeContext {
  readonly options: NativeInteractionOptions;
  readonly limits: LimitsOptions;
  readonly sessionOptions: SessionOptions;
  readonly referencesOptions: ReferencesOptions;
  readonly running: Map<string, { readonly cancel: () => void | Promise<void>; readonly action: string }>;
  readonly activeRequests: Set<string>;
}

export interface NativeActionContext {
  runningCancel?: () => void;
}

export interface NativeTreeContext {
  readonly limits: LimitsOptions;
  remaining: number;
}
