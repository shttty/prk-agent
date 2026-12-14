// Rebrand the embedded Pi SDK as "prk" (Pi's documented fork hook, `piConfig` in its own package.json).
// Effect: project-level dirs become `.prk/` instead of `.pi/`, and the agent-dir env var becomes
// PRK_CODING_AGENT_DIR. Runs as postinstall; the Gateway refuses to start if it was skipped.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PRK_PI_CONFIG = Object.freeze({ name: "prk", configDir: ".prk" });

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const path = join(root, "node_modules", "@earendil-works", "pi-coding-agent", "package.json");
const text = readFileSync(path, "utf8");
const pkg = JSON.parse(text);
// Reverify every approved seam when upgrading Pi.
if (pkg.version !== "1.10.0") throw new Error(`PRK patches require Pi 1.10.0; found ${pkg.version}`);
if (JSON.stringify(pkg.piConfig) !== JSON.stringify(PRK_PI_CONFIG)) {
  pkg.piConfig = { ...PRK_PI_CONFIG };
  writeFileSync(path, `${JSON.stringify(pkg, null, "\t")}\n`);
  console.log(`patched ${path}: piConfig = ${JSON.stringify(PRK_PI_CONFIG)}`);
}

const sdk = join(dirname(path), "dist", "core");
function patchFile(relative, edits) {
  const target = join(sdk, relative);
  const original = readFileSync(target, "utf8");
  let source = original;
  for (const [before, after, count = 1] of edits) {
    const parts = source.split(after);
    if (parts.length === count + 1 && parts.every((part) => !part.includes(before))) continue;
    if (parts.length !== 1 || source.split(before).length !== count + 1) {
      throw new Error(`patch-pi: expected ${count} matching anchors in ${target}: ${before}`);
    }
    source = source.replaceAll(before, () => after);
  }
  if (source !== original) writeFileSync(target, source);
}

// Approved PRK provider policy seam.
const policyType = '(request: { providerId: string; extensionPath: string; source: string; operation: "register" | "unregister" }) => boolean | string';
patchFile("resource-loader.d.ts", [["    extensionFactories?: InlineExtension[];", `    extensionFactories?: InlineExtension[];\n    /** PRK Pi 1.10.0 seam: true allows, false acknowledges, string reports a policy error. */\n    providerPolicy?: ${policyType};\n    providerOnly?: boolean;`]]);
patchFile("extensions/loader.d.ts", [["createExtensionRuntime(): ExtensionRuntime;", `createExtensionRuntime(options?: { providerPolicy?: ${policyType}; providerOnly?: boolean }): ExtensionRuntime;`], ["Promise<Extension>;", "Promise<Extension | null>;"]]);
patchFile("extensions/types.d.ts", [["export interface ExtensionRuntimeState {", `export interface ExtensionRuntimeState {\n    providerPolicy?: ${policyType};\n    providerOnly?: boolean;\n    providerPolicyErrors: Array<{ path: string; error: string; code: "PROVIDER_POLICY"; providerId: string; operation: "register" | "unregister" }>;\n    reportProviderPolicyError?: (error: ExtensionError) => void;`], ["        error: string;\n    }>;\n    warnings?", '        error: string;\n        code?: "PROVIDER_POLICY";\n        providerId?: string;\n        operation?: "register" | "unregister";\n    }>;\n    warnings?']]);
const checkPolicy = `    const pendingProviderChanges = [];
    let hasProvider = false;
    const applyProviderChange = (operation, providerId, change) => {
        const apply = () => {
            const decision = runtime.providerPolicy?.({ operation, providerId, extensionPath: extension.path });
            if (typeof decision === "string") {
                const diagnostic = { path: extension.path, error: decision, code: "PROVIDER_POLICY", providerId, operation };
                runtime.providerPolicyErrors.push(diagnostic);
                runtime.reportProviderPolicyError?.({ extensionPath: extension.path, event: "provider_policy", error: decision });
            }
            if (decision === false || typeof decision === "string") return;
            if (operation === "register") hasProvider = true;
            change();
        };
        if (state === "loading") pendingProviderChanges.push(apply);
        else apply();
    };
`;
patchFile("extensions/loader.js", [
  ["export function createExtensionRuntime() {", "export function createExtensionRuntime(options = {}) {"],
  ["        pendingProviderRegistrations: [],", "        providerPolicy: options.providerPolicy,\n        providerOnly: options.providerOnly,\n        providerPolicyErrors: [],\n        pendingProviderRegistrations: [],"],
  ['    const applyRuntimeChange = (change) => {', `${checkPolicy}    const applyRuntimeChange = (change) => {`],
  ["        pendingFlagValues.clear();", "        pendingFlagValues.clear();\n        pendingProviderChanges.length = 0;"],
  ["applyRuntimeChange(() => runtime.registerProvider(providerOrName, config, extension.path));", 'applyProviderChange("register", providerOrName, () => runtime.registerProvider(providerOrName, config, extension.path));'],
  ["applyRuntimeChange(() => runtime.registerNativeProvider(providerOrName, extension.path));", 'applyProviderChange("register", providerOrName.id, () => runtime.registerNativeProvider(providerOrName, extension.path));'],
  ["applyRuntimeChange(() => runtime.unregisterProvider(name, extension.path));", 'applyProviderChange("unregister", name, () => runtime.unregisterProvider(name, extension.path));'],
  ["            runtime.assertActive();\n            for (const [name, value] of pendingFlagValues)", `            runtime.assertActive();
            for (const apply of pendingProviderChanges) apply();
            if (runtime.providerOnly && !hasProvider) {
                state = "failed";
                for (const unsubscribe of loadingUnsubscribers) unsubscribe();
                clearPending();
                return false;
            }
            for (const [name, value] of pendingFlagValues)`],
  ["        load.commit();", "        if (load.commit() === false) return null;"],
]);
const providerSource = 'this.resourceMetadataByPath?.get(request.extensionPath)?.origin === "package" ? this.resourceMetadataByPath.get(request.extensionPath).source : request.extensionPath';
const runtimeCreation = `createExtensionRuntime({ providerOnly: this.providerOnly, providerPolicy: this.providerPolicy && ((request) => this.providerPolicy({ ...request, source: ${providerSource} })) })`;
patchFile("resource-loader.js", [
  ["        this.eventBus = options.eventBus ?? createEventBus();", "        this.eventBus = options.eventBus ?? createEventBus();\n        this.providerPolicy = options.providerPolicy;\n        this.providerOnly = options.providerOnly;"],
  ["loadExtensionsCached(extensionPaths, this.cwd, this.eventBus);", `loadExtensionsCached(extensionPaths, this.cwd, this.eventBus, ${runtimeCreation});`],
  ["loadExtensionsCached(paths.filter((path) => !isBuiltinPath(path)), this.cwd, this.eventBus, runtime);", `loadExtensionsCached(paths.filter((path) => !isBuiltinPath(path)), this.cwd, this.eventBus, runtime ?? ${runtimeCreation});`],
  ["                extension.hidden = true;", "                if (!extension) continue;\n                extension.hidden = true;"],
  ["                extension.hidden = isNamed && input.hidden;", "                if (!extension) continue;\n                extension.hidden = isNamed && input.hidden;"],
  ["        this.extensionsResult = this.extensionsOverride ? this.extensionsOverride(extensionsResult) : extensionsResult;", `        const loadErrors = extensionsResult.errors;
        Object.defineProperty(extensionsResult, "errors", { enumerable: true, get: () => [...loadErrors, ...extensionsResult.runtime.providerPolicyErrors] });
        this.extensionsResult = this.extensionsOverride ? this.extensionsOverride(extensionsResult) : extensionsResult;`],
]);
patchFile("extensions/runner.js", [["    bindCore(actions, contextActions, providerActions) {", '    bindCore(actions, contextActions, providerActions) {\n        this.runtime.reportProviderPolicyError = (error) => this.emitError(error);']]);
console.log("Pi 1.10.0 provider policy seam applied");

// The remote tools host ships Pi without PRK's tokenizer. Model-less callers stay native.
const meter = `import { createRequire } from "node:module";
const requireMeter = createRequire(import.meta.url);
let meter;
function tokenMeter() {
    return meter ??= requireMeter("../../../../../../scripts/token-meter.cjs");
}
function textUnits(text, model) {
    return model ? tokenMeter().textUnits(text, model) : text.length;
}
function sameEncoding(message, model) {
    return !model || tokenMeter().sameEncoding(message, model);
}`;
function withModel(call, argument = "model", count = 1) {
  return [call, `${call.slice(0, -1)}, ${argument})`, count];
}
const modelType = "model?: { id: string; provider: string }";
const tokenDoc = ["Estimate token count for a message using chars/4 heuristic.\n * This is conservative (overestimates tokens).",
  "Estimate tokens with the target encoding (unknown: UTF-8 bytes/3.5), or chars/4 when no model is supplied."];
patchFile("compaction/compaction.d.ts", [
  tokenDoc,
  withModel("estimateTokens(message: AgentMessage)", modelType),
  withModel("getLastAssistantUsage(entries: SessionEntry[])", modelType),
  withModel("estimateContextTokens(messages: AgentMessage[])", modelType),
  withModel("estimateProjectedContextTokens(projection: SessionProjection, branchEntries: SessionEntry[])", modelType),
  withModel("findCutPoint(entries: SessionEntry[], startIndex: number, endIndex: number, keepRecentTokens: number)", modelType),
  withModel("prepareCompaction(pathEntries: SessionEntry[], settings: CompactionSettings)", modelType),
]);
patchFile("compaction/compaction.js", [
  ['import { combineUsage } from "../usage-totals.js";\nimport { computeFileLists,',
    `import { combineUsage } from "../usage-totals.js";\n${meter}\nimport { computeFileLists,`],
  tokenDoc,
  withModel("estimateTextAndImageContentChars(content)"),
  withModel("estimateTextAndImageContentChars(system.content)"),
  withModel("estimateTextAndImageContentChars(message.content)", "model", 2),
  ...["content", "block.text", "section", "JSON.stringify(system.toolsAdded)", "block.thinking", "block.name",
    "JSON.stringify(block.arguments)", "message.command", "message.output", "message.summary"]
    .map((text) => [`${text}.length`, `textUnits(${text}, model)`, text === "block.text" ? 2 : 1]),
  withModel("estimateTokens(message)", "model", 5),
  withModel("estimateTokens(messages[i])"),
  withModel("estimateTokens(currentSystem)"),
  // Reject the most recent valid usage on mismatch; never search further back for a matching model.
  withModel("getLastAssistantUsage(entries)"),
  ["return usage;", "return sameEncoding(entry.message, model) ? usage : undefined;"],
  withModel("getLastAssistantUsageInfo(messages)", "model", 2),
  ["return { usage, index: i };", "return sameEncoding(messages[i], model) ? { usage, index: i } : undefined;"],
  withModel("estimateContextTokens(messages)"),
  withModel("estimateProjectedContextTokens(projection, branchEntries)"),
  // Validate provenance before tokenizing: the projection already has a full recount with only the current system.
  ["const usageTokens = calculateContextTokens(usageInfo.usage);", `return estimateFromUsage(messages, usageInfo, model);
}
function estimateFromUsage(messages, usageInfo, model) {
    const usageTokens = calculateContextTokens(usageInfo.usage);`],
  ["const estimate = estimateContextTokens(projection.messages);\n    if (estimate.lastUsageIndex !== null)",
    "const usageInfo = getLastAssistantUsageInfo(projection.messages, model);\n    if (usageInfo)"],
  ["estimate.lastUsageIndex < nextMessageIndex", "usageInfo.index < nextMessageIndex"],
  ["return estimate;", "return estimateFromUsage(projection.messages, usageInfo, model);"],
  withModel("findCutPoint(entries, startIndex, endIndex, keepRecentTokens)"),
  withModel("findProjectedCutPoint(entries, startIndex, endIndex, keepRecentTokens)"),
  withModel("prepareCompaction(pathEntries, settings)"),
  withModel("estimateProjectedContextTokens(projection, pathEntries)"),
  withModel("findProjectedCutPoint(projectedEntries, boundaryStart, boundaryEnd, settings.keepRecentTokens)"),
]);
patchFile("compaction/branch-summarization.d.ts", [withModel("prepareBranchEntries(entries: SessionEntry[], tokenBudget?: number)", modelType)]);
patchFile("compaction/branch-summarization.js", [
  withModel("prepareBranchEntries(entries, tokenBudget = 0)"),
  withModel("prepareBranchEntries(entries, tokenBudget)"),
  withModel("estimateTokens(message)"),
]);
patchFile("agent-session.js", [
  withModel("estimateMessagesTokens(messages)"),
  withModel("estimateTokens(message)"),
  withModel("estimateProjectedContextTokens(projection, this.sessionManager.getBranch())"),
  withModel("estimateProjectedContextTokens(manager.buildSessionProjection(), manager.getBranch())", "this._limitsModel()"),
  withModel("estimateProjectedContextTokens(projection, branch)", "model", 2),
  withModel("estimateContextTokens(messages)"),
  ["const contextWindow = (messageModel ?? this.model)?.contextWindow ?? 0;",
    "const model = messageModel ?? this.model;\n        const contextWindow = model?.contextWindow ?? 0;"],
  // A switch bypasses direct usage; the projection can still reuse it if the encoding matches.
  ["const directContextTokens = assistantMessage.usage ?", "const directContextTokens = sameModel && assistantMessage.usage ?"],
  ["if (hasContextEdits) {", "if (hasContextEdits || !sameModel) {"],
  // Use the physical target when known. Leave settings and summary routing on Pi's selected model.
  withModel('\n        await this._runAutoCompaction("threshold", false)'),
  withModel('\n                await this._runAutoCompaction("threshold", false)', "route.model"),
  withModel('return await this._runAutoCompaction("threshold", false)'),
  withModel('this._runAutoCompaction("overflow", false)'),
  withModel('this._runAutoCompaction("overflow", willRetry)'),
  withModel("async _runAutoCompaction(reason, willRetry)", "tokenModel"),
  ["            const settings = this.settingsManager.getCompactionSettings(model);",
    "            const tokenModel = this._limitsModel();\n            const settings = this.settingsManager.getCompactionSettings(model);"],
  withModel("prepareCompaction(pathEntries, settings)", "tokenModel", 2),
  withModel("estimateMessagesTokens(this.sessionManager.buildSessionProjection().messages)", "tokenModel", 2),
]);
console.log("Pi 1.10.0 model-aware token estimates applied");
