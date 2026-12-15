import type { TargetLease } from "../../target-channel/lease/lease-types.ts";
import type { HostContext } from "../host/host-state.ts";
import type { SpawnTaskRequest } from "../../plugins/sessions/session-types.ts";
import { selectDerivationModel } from "../../config/derivation/select-model.ts";
import { DEFAULT_DERIVATION_ROLE, DEFAULT_MAX_DERIVATION_DEPTH } from "../../config/derivation/derivation-types.ts";
import { randomUUID } from "node:crypto";
import { DERIVED_SESSION_TYPE } from "../../plugins/sessions/derivation-protocol.ts";
import { readSessionIdentity } from "./read-session-identity.ts";
import { releaseWorktree } from "./worktrees/release-worktree.ts";
import { createWorktree } from "./worktrees/create-worktree.ts";
import { readSpawnableRoles } from "./read-spawnable-roles.ts";
import { resolveDerivedCapabilities } from "./resolve-derived-capabilities.ts";
import { readNativeSettings } from "../../sessions/history/read-native-settings.ts";
import { selectedSpeed } from "../../sessions/session-settings/selected-speed.ts";
import { supportsSpeed } from "../../sessions/session-settings/supports-speed.ts";

export async function spawnDerived(ctx: HostContext, parentSessionId: string, request: SpawnTaskRequest, context: string): Promise<{ sessionId: string; sessionName?: string; taskId: string }> {
  const parent = ctx.host.collection.get(parentSessionId);
  if (!parent?.session.model) throw new Error("The creating session has no active model.");
  if (typeof request.label !== "string" || !request.label.trim()) throw new Error("A non-empty label is required for every child task.");
  const config = ctx.derivation.derivationConfig;
  const childDepth = (readSessionIdentity(ctx, parentSessionId)?.depth ?? 0) + 1;
  const maxDepth = config.maxDepth ?? DEFAULT_MAX_DERIVATION_DEPTH;
  if (childDepth > maxDepth) throw new Error(`Maximum derivation depth ${maxDepth} reached; child depth ${childDepth} is not allowed.`);
  const parentEntry = ctx.methods.storedSession(parentSessionId);
  const lifecycle = request.lifecycle ?? ctx.host.config.session.defaultDerivedLifecycle;
  const roleName = request.role ?? DEFAULT_DERIVATION_ROLE;
  if (!Object.hasOwn(config.roles, roleName)) {
    throw new Error(`Unknown configured role ${JSON.stringify(roleName)}. Role is not a task label; call space_status() for configured role names or omit role to use ${DEFAULT_DERIVATION_ROLE}.`);
  }
  const spawnable = readSpawnableRoles(ctx, parentSessionId).map(({ name }) => name);
  if (!spawnable.includes(roleName)) {
    throw new Error(spawnable.length === 0 ? "This role or delegation policy does not allow spawning child sessions." : `This role and delegation policy may only spawn roles: ${spawnable.join(", ")}; requested ${JSON.stringify(roleName)}.`);
  }
  const role = config.roles[roleName];
  const chosen = selectDerivationModel(config, { ...request, lifecycle }, {
    model: parent.session.model, thinkingLevel: parent.session.thinkingLevel,
  }, parent.session.modelRuntime);
  const source = parent.session.model;
  const model = `${chosen.model.provider}/${chosen.model.id}`;
  const level = source && supportsSpeed(source) && supportsSpeed(chosen.model)
    ? selectedSpeed(readNativeSettings(parent.session.sessionManager, ctx.host.config.limits), `${source.provider}/${source.id}`, ctx.host.config.session.defaultSpeed)
    : undefined;
  const target = request.target ?? parentEntry.target;
  if (!target) throw new Error("Derived session creation requires a target; discover configured instances with space_status().");
  const baseCwd = request.cwd ?? (target === parentEntry.target ? parentEntry.cwd : ctx.instances.targets.find((entry) => entry.id === target)?.kernel.cwd);
  const isolated = request.isolated ?? role?.isolated ?? config.defaultIsolated ?? false;
  const toolMode = role?.toolMode ?? config.defaultToolMode ?? ctx.host.config.session.workerTools;
  const capabilities = resolveDerivedCapabilities(config, role);
  // A child joins its creator's project; session_manage or the user can move it afterwards.
  const project = parentEntry.projectId !== undefined && parentEntry.projectName !== undefined ? { id: parentEntry.projectId, name: parentEntry.projectName } : null;
  const taskId = randomUUID();
  // Hold the target channel through rollback so release queues behind a timed-out create.
  let checkout: { sessionId: string; lease: TargetLease } | undefined;
  const created = await ctx.methods.createManagedSession({ target, cwd: baseCwd, label: request.label }, async (manager) => {
    if (isolated) checkout = { sessionId: manager.getSessionId(), lease: ctx.host.channels.acquire(target) };
    const worktree = checkout ? await createWorktree(ctx, checkout.lease, baseCwd!, checkout.sessionId) : undefined;
    manager.appendCustomEntry("gateway-native-session-state", { version: 1, toolMode,
      ...(level === undefined ? {} : { speed: { sessionId: manager.getSessionId(), model, level } }),
      ...(capabilities ? { capabilities } : {}) });
    if (project) manager.appendCustomEntry("gateway-session-project", { version: 1, project });
    manager.appendCustomEntry(DERIVED_SESSION_TYPE, {
      sessionId: manager.getSessionId(),
      createdBy: parentEntry.sessionId, owner: parentEntry.sessionId, taskId, task: request.task, context, lifecycle, phase: "working", startedAt: Date.now(),
      ...(request.outputSchema === undefined ? {} : { outputSchema: request.outputSchema }),
      role: roleName,
      model, thinkingLevel: chosen.thinkingLevel,
      ...(chosen.instructions ? { instructions: chosen.instructions } : {}),
      ...(worktree ? { isolated: true, repoRoot: worktree.repoRoot, worktreeRoot: worktree.worktreeRoot, baseCommit: worktree.baseCommit } : {}),
    });
    manager.appendModelChange(chosen.model.provider, chosen.model.id);
    manager.appendThinkingLevelChange(chosen.thinkingLevel);
    return worktree?.cwd;
  }).catch(async (error) => {
    if (checkout && !ctx.host.history.get(checkout.sessionId)) await releaseWorktree(ctx, checkout.sessionId, checkout.lease);
    throw error;
  }).finally(() => checkout?.lease.release().catch((error) => {
    console.error(`[${new Date().toISOString()}] Worktree ${checkout?.sessionId} channel close failed.`, error);
  }));
  const admission = await ctx.methods.sessionHost(created.session.sessionId).submit({
    requestId: `derived-task:${taskId}`,
    message: `[Task from parent session ${parentEntry.sessionId} / task=${taskId}]\n# Shared context\n${context}\n# Your assignment\n${request.task}\n${request.outputSchema === undefined ? "" : `# Required structured output\nSubmit session_result output matching this JSON Schema: ${JSON.stringify(request.outputSchema)}\n`}Submit the result with session_result. Cite file:line and commands with exit codes.`,
  });
  if (!admission.accepted) throw new Error(`Derived session ${created.session.sessionId} was created but task admission failed: ${admission.error}. Inspect this session; do not blindly spawn another.`);
  void admission.completion.then((completion) => {
    if (completion.status !== "completed") console.error(`[${new Date().toISOString()}] Derived task ${taskId} in ${created.session.sessionId} ended ${completion.status}; session retained. ${completion.error?.message ?? ""}`);
  });
  return { sessionId: created.snapshot.sessionId, ...(created.session.label ? { sessionName: created.session.label } : {}), taskId };
}
