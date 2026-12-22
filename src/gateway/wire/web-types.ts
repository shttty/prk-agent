// The only src/ file web/ may import, and only with `import type` (enforced by web's eslint config): the wire and
// snapshot shapes the browser receives. Declare a shape by re-exporting it from the subsystem that owns it; never
// copy it into web/. web/tsconfig.json type-checks every src file these re-exports reach.
// Grouped by source module (alphabetical by path); each type is exported once, whichever web directory uses it.

export type { PeerDelivery, PeerMessage } from "../../../shared/session-messages/message-types.ts";
export type { ThemeDocument, ThemeEntry, ThemeImport, ThemeLibrary, ThemeMode, ThemePreview, ThemeWarning } from "../../../shared/themes.ts";
export type { TurnOutline, TurnOutlineEntry } from "../../../shared/turn-outline/turn-outline-types.ts";
export type { UiReplayChain } from "../../http/replays/handle-replay-request.ts";
export type { CapabilitySwitches } from "../../config/capabilities/capability-types.ts";
export type { DerivationSettings } from "../../config/derivation/derivation-types.ts";
export type { ConfigurationIssue } from "../../config/execution-target/configuration-issue.ts";
export type { KernelExecutionSettings } from "../../config/kernel/kernel-options.ts";
export type { MainSpaceConfig, MainSpaceSettings } from "../../config/main/main-types.ts";
export type { DelegationLevel, DelegationPolicy } from "../../config/session/delegation-levels.ts";
export type { ArchiveGroup, ArchivePreview, ArchivePreviewSession, ArchivedSession, ProjectArchivePreview, ProjectArchiveResult } from "../archives/archive-types.ts";
export type { TargetEnvironmentSnapshot } from "../instance-environments/environment-types.ts";
export type { AbsoluteListing, EditableExecutionTarget, InspectTargetResult, PublicExecutionTarget, TargetConnection } from "../instances/instance-types.ts";
export type { ModelCatalog, ModelCatalogRefresh, ModelDefaultsChange, ModelDefaultsSettings } from "../models/model-types.ts";
export type { ProviderModelsList, ProviderModelsDiscovery, ProviderModelsChange, ProviderModel, ModelTemplate, ProviderModelFields } from "../models/provider-models/provider-model-types.ts";
export type { CreateProjectRequest, ProjectDefaults, ProjectSnapshot } from "../projects/project-types.ts";
export type { ProviderAuthEntry, ProviderAuthEvent, ProviderAuthInfoLink, ProviderAuthList, ProviderAuthPrompt, ProviderAuthSource, ProviderAuthType, ProviderLoginSnapshot, ProviderLoginStatus, ProviderLogoutResult, ProviderSourceInput, ProviderSourceResult } from "../provider-auth/auth-types.ts";
export type { EntryRecord, EntryChangedEvent } from "../../../shared/entry-bindings/entry-types.ts";
export type { CreatedSession, RecoverSessionRequest, SessionSnapshot, WorkbenchSnapshot } from "../session-views/session-view-types.ts";
export type { ToolContent, ToolContentPreview } from "../tool-content/content-types.ts";
export type { NativeActionResult, WireParams } from "./wire-types.ts";
export type { KernelSnapshot } from "../../kernel/kernel-types.ts";
export type { MetricView } from "../../monitor/custom-metrics/custom-metrics-types.ts";
export type { MonitorHistory } from "../../monitor/sample-history/sample-history-types.ts";
export type { SessionChanges, SessionMonitor } from "../../monitor/session-monitor/session-monitor-types.ts";
export type { MonitoredProcess } from "../../monitor/telemetry/process-types.ts";
export type { MachineSample, RemoteHostMonitor } from "../../monitor/telemetry/telemetry-types.ts";
export type { AskQuestion } from "../../plugins/ask/tools/ask-types.ts";
export type { DerivedSessionInfo } from "../../plugins/sessions/session-types.ts";
export type { ManagedSessionSnapshot, SessionRecovery, SessionState } from "../../sessions/collection/collection-types.ts";
export type { HostedExtensionUiSnapshot, HostedNode } from "../../sessions/extension-ui/ui-types.ts";
export type { SessionReadIssue } from "../../sessions/history/history-types.ts";
export type { KernelCellDelivery } from "../../sessions/history/kernel-cells/delivery-types.ts";
export type { QueueCode } from "../native-interactions/send-records/send-record-types.ts";
export type { HostState, SessionHostEvent, SessionHostSnapshot } from "../../sessions/host/host-types.ts";
export type { HostOperationSnapshot, OperationCompletion } from "../../sessions/host/operations/operation-types.ts";
export type { MemoryChange } from "../../sessions/memory/memory-types.ts";
export type { NativeCatalog, NativeReferenceCandidate } from "../../sessions/native-interaction/native-types.ts";
export type { CapturedRequest, Delta, MessageChange, MessageOutline, PromptDiff, PromptMessagesPart, PromptReport, PromptToolsPart } from "../../sessions/prompt-capture/capture-types.ts";
export type { TerminalControl, TerminalEvent, TerminalSnapshot } from "../../workspace/terminals/terminals-types.ts";

export type { WireReason } from "./wire-reason.ts";
export type { NativeCode } from "./native-code.ts";
export type { BuiltinCapabilityGroupId } from "../../config/capabilities/capability-types.ts";
export type { BuiltinDelegationId } from "../../config/session/delegation-levels.ts";
export type { ThemeContrastId } from "../themes/inspect-contrast.ts";
