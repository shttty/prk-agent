import { getSupportedThinkingLevels } from "@earendil-works/pi-ai";
import type { NativeContext, NativeCatalog, NativeCommand, NativeInputPrefix, NativeTarget } from "../native-types.ts";
import { THINKING_LEVELS } from "../native-constants.ts";
import { dynamicResources } from "./read-sdk-resources.ts";
import { staticCommands, replyForkAction } from "./command-metadata.ts";
import { commandAvailability } from "./command-availability.ts";
import { readNativeSessionState } from "../../history/read-native-session-state.ts";
import { supportsSpeed } from "../../session-settings/supports-speed.ts";

export function catalog(ctx: NativeContext, target: NativeTarget): NativeCatalog {
  const { limits } = ctx;
  const dynamic = dynamicResources(target);
  const runtime = target.session?.modelRuntime ?? target.modelRuntime;
  const native = readNativeSessionState(target.manager, limits);
  const separator = native.model?.indexOf("/") ?? -1;
  const activeModel = target.session?.model ?? (separator > 0 ? runtime?.getModel(native.model!.slice(0, separator), native.model!.slice(separator + 1)) : undefined);
  const thinkingCandidates = activeModel
    ? (getSupportedThinkingLevels(activeModel) as readonly string[]).map((level) => ({ value: level, label: level, available: true }))
    : [...THINKING_LEVELS].map((level) => ({ value: level, label: level, available: false, code: "no-active-model" as const }));
  const scopedCandidates = (runtime?.getAvailableSnapshot() ?? []).map((model) => {
    const value = `${model.provider}/${model.id}`;
    return { value, label: value, available: true };
  });
  const commands = staticCommands.map((command): NativeCommand => {
    const argumentsList = command.arguments?.map((argument) => argument.name === "level"
      ? { ...argument, candidates: thinkingCandidates }
      : argument.name === "models" ? { ...argument, candidates: scopedCandidates } : argument);
    return { ...command, ...(argumentsList === undefined ? {} : { arguments: argumentsList }), availability: commandAvailability(command, target) };
  });
  const extensionNames = new Set(dynamic.commands.filter((command) => command.source === "extension").map((command) => command.name));
  const staticNames = new Set(commands.map((command) => command.name));
  const allCommands = [...commands.filter((command) => !extensionNames.has(command.name)), ...dynamic.commands.filter((command) => command.source !== "extension" && !extensionNames.has(command.name) && !staticNames.has(command.name)), ...dynamic.commands.filter((command) => command.source === "extension")];
  const actions = allCommands.map((command) => {
    const sendOnly = command.source === "skill" || command.source === "template" || extensionNames.has(command.name);
    const availability = sendOnly ? { enabled: false, code: "send-only" as const } : command.availability;
    return { name: command.name, effect: command.effect, risk: command.risk, ...availability };
  });
  actions.push(
    { name: replyForkAction.name, effect: replyForkAction.effect, risk: replyForkAction.risk, ...commandAvailability(replyForkAction, target) },
    { name: "reference-candidates", effect: "read", risk: "none", enabled: !target.readOnly, ...(!target.readOnly ? {} : { code: "read-only" as const }) },
    { name: "reference-read", effect: "read", risk: "none", enabled: !target.readOnly, ...(!target.readOnly ? {} : { code: "read-only" as const }) },
    { name: "tree-read", effect: "read", risk: "none", enabled: true },
    { name: "tree-label", effect: "session", risk: "low", enabled: !target.readOnly, ...(!target.readOnly ? {} : { code: "read-only" as const }) },
    { name: "tree-filter", effect: "presentation", risk: "none", enabled: true },
    { name: "tree-fold", effect: "presentation", risk: "none", enabled: true },
    { name: "tree-copy", effect: "presentation", risk: "none", enabled: true },
    { name: "dequeue", effect: "context", risk: "low", enabled: !!target.host, ...(target.host ? {} : { code: "no-active-host" as const }) },
    { name: "cancel-native", effect: "context", risk: "low", enabled: !!target.session, ...(target.session ? {} : { code: "no-active-session" as const }) },
    { name: "tool-mode", effect: "session", risk: "low", enabled: !!target.setToolMode && !target.readOnly },
    { name: "speed", effect: "session", risk: "model", enabled: !target.readOnly && supportsSpeed(activeModel) },
    { name: "delegation", effect: "session", risk: "low", enabled: !!target.setDelegation && !target.readOnly },
    { name: "local-tools", effect: "session", risk: "low", enabled: !!target.setLocalTools && !target.readOnly },
    { name: "capabilities", effect: "session", risk: "low", enabled: !!target.capabilityCatalog },
  );
  const inputPrefixes: readonly NativeInputPrefix[] = [
    { prefix: "/", enabled: true, kind: "native-command" },
    { prefix: "!", enabled: false, kind: "shell", code: "shell-disabled" },
    { prefix: "!!", enabled: false, kind: "shell-detached", code: "shell-disabled" },
  ];
  return Object.freeze({
    version: 1,
    target: { sessionId: target.sessionId, state: target.state, readOnly: target.readOnly, local: target.local === true, ...(target.target === undefined ? {} : { target: target.target }), current: {
      model: target.session?.model ? `${target.session.model.provider}/${target.session.model.id}` : native.model,
      thinkingLevel: target.session?.thinkingLevel ?? native.thinkingLevel,
      scopedModels: target.session?.scopedModels.map((entry) => `${entry.model.provider}/${entry.model.id}`) ?? native.scopedModels,
      autoCompaction: target.session?.autoCompactionEnabled ?? native.autoCompaction,
      autoRetry: target.session?.autoRetryEnabled ?? native.autoRetry,
      ...(target.toolMode === undefined ? {} : { toolMode: target.toolMode }), ...(target.delegation === undefined ? {} : { delegation: target.delegation }), localTools: target.localTools ?? false, requiresReload: target.requiresReload ?? false,
    } },
    commands: Object.freeze(allCommands),
    actions: Object.freeze(actions),
    inputPrefixes: Object.freeze(inputPrefixes),
    resources: Object.freeze(dynamic.resources),
    diagnostics: Object.freeze(dynamic.diagnostics),
    references: {
      targetFile: target.target && !target.readOnly
        ? { enabled: true, code: "target-file-target-only" as const, candidates: [] }
        : { enabled: false, code: "target-file-unavailable" as const, candidates: [] },
      browserUpload: { enabled: !target.readOnly, ...(target.readOnly ? { code: "read-only" as const } : {}) },
    },
  });
}
