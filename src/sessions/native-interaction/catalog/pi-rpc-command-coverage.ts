import type { RpcCommand } from "@earendil-works/pi-coding-agent";
import type { Method } from "../../../gateway/wire/wire-types.ts";

type RpcCoverage =
  | { status: "mapped"; method: Method; detail?: string }
  | { status: "excluded"; reason: string };

// Correspondences for Pi upgrades, not a dispatch table or a promise of wire parity.
export const piRpcCommandCoverage = {
  prompt: { status: "mapped", method: "send" },
  steer: { status: "mapped", method: "send", detail: 'queue: "steer"' },
  follow_up: { status: "mapped", method: "send", detail: 'queue: "followUp"' },
  abort: { status: "mapped", method: "cancel", detail: "Targets a Gateway operation ID." },
  clear_queue: { status: "mapped", method: "nativeAction", detail: 'action: "dequeue"' },
  new_session: { status: "mapped", method: "nativeAction", detail: 'action: "new" creates an independent managed session and keeps the source open.' },
  get_state: { status: "mapped", method: "state", detail: "Returns a Gateway snapshot rather than RpcSessionState." },
  set_model: { status: "mapped", method: "nativeAction", detail: 'action: "model"' },
  cycle_model: { status: "excluded", reason: 'PRK exposes explicit model selection, not an SDK cycle action; "scoped-models" only sets the scope.' },
  get_available_models: { status: "mapped", method: "modelCatalog" },
  set_thinking_level: { status: "mapped", method: "nativeAction", detail: 'action: "thinking"' },
  cycle_thinking_level: { status: "excluded", reason: "PRK exposes explicit thinking-level selection, not an SDK cycle action." },
  get_available_thinking_levels: { status: "mapped", method: "nativeCapabilities", detail: 'The "thinking" command lists candidates for the current model.' },
  set_steering_mode: { status: "excluded", reason: "PRK supports per-send steer delivery but does not expose the SDK steering queue consumption mode." },
  set_follow_up_mode: { status: "excluded", reason: "PRK supports per-send followUp delivery but does not expose the SDK follow-up queue consumption mode." },
  compact: { status: "mapped", method: "nativeAction", detail: 'action: "compact" reports the outcome through Gateway operation events.' },
  set_auto_compaction: { status: "mapped", method: "nativeAction", detail: 'action: "settings", args.autoCompaction' },
  set_auto_retry: { status: "mapped", method: "nativeAction", detail: 'action: "settings", args.autoRetry' },
  abort_retry: { status: "excluded", reason: "PRK can cancel the operation, but has no retry-only cancellation action." },
  bash: { status: "excluded", reason: "PRK does not run the Pi RPC user shell on the Gateway; tool and terminal execution use separate paths." },
  abort_bash: { status: "excluded", reason: "PRK does not host a Pi RPC user shell to abort." },
  get_session_stats: { status: "mapped", method: "nativeAction", detail: 'action: "session" returns the stats without the SDK session file path.' },
  export_html: { status: "mapped", method: "nativeAction", detail: 'action: "export", args.format: "html" returns a bounded download, not a caller-specified output path.' },
  switch_session: { status: "excluded", reason: "PRK routes requests by managed session ID instead of switching a runtime to a caller-supplied session file." },
  fork: { status: "mapped", method: "nativeAction", detail: 'action: "fork-reply" branches through a persisted assistant reply, not before a selected user message.' },
  clone: { status: "mapped", method: "nativeAction", detail: 'action: "clone" creates an independent managed session.' },
  get_fork_messages: { status: "excluded", reason: 'PRK forks at assistant replies; it has no picker for SDK user messages.' },
  get_entries: { status: "excluded", reason: "PRK exposes projected history, not raw SDK entries or incremental reads by SDK entry ID." },
  get_tree: { status: "mapped", method: "nativeAction", detail: 'action: "tree-read" returns a bounded projection and the active leaf.' },
  get_last_assistant_text: { status: "mapped", method: "nativeAction", detail: 'action: "copy"' },
  set_session_name: { status: "mapped", method: "renameSession" },
  get_messages: { status: "mapped", method: "messages", detail: "Returns Gateway message projections rather than raw SDK messages." },
  get_commands: { status: "mapped", method: "nativeCapabilities", detail: "Returns a PRK command catalog that also includes built-ins." },
} as const satisfies Record<RpcCommand["type"], RpcCoverage>;
