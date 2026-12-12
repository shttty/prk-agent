import { Buffer } from "node:buffer";
import type { SessionsGateway } from "../../plugins/sessions/gateway-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { isUserSession } from "./is-user-session.ts";
import { findActiveProjectByName } from "../projects/find-active-project.ts";
import { requireDefaultModel } from "../models/require-default-model.ts";

export async function openSession(ctx: HostContext, actor: string, { project, label, message, subscribe }: Parameters<SessionsGateway["open"]>[0]) {
  const source = ctx.methods.storedSession(actor);
  if (!isUserSession(ctx, source)) throw new Error("A child session cannot open a top-level session. Hand the work to your parent.");
  const isMain = ctx.methods.isMainSession(actor);
  const shouldSubscribe = subscribe ?? (isMain ? ctx.host.config.main.defaultSubscribe : false);
  if (shouldSubscribe && !isMain) throw new Error("Only a main session can open with subscribe: true.");
  if (!label.trim()) throw new Error("A non-empty handoff session label is required.");
  const body = message.trim();
  if (!body || Buffer.byteLength(body, "utf8") > 16 * 1024 || body.length > ctx.host.config.session.maxMessageChars) throw new Error("Invalid handoff message: provide a non-empty body within the message limit (at most 16 KiB UTF-8).");
  const name = project?.trim();
  const record = name === undefined || name === "main" ? undefined : findActiveProjectByName(ctx, name);
  if (project !== null && !record) throw new Error("Choose an existing project by name or null for unclassified; main is not a handoff destination.");
  const membership = record ? { id: record.id, name: record.name } : undefined;
  let target: string;
  let cwd: string | undefined;
  if (record === undefined || source.projectId === record.id) {
    target = source.target;
    cwd = source.cwd;
  } else if (record.defaultTarget && ctx.instances.targets.some(({ id }) => id === record.defaultTarget)) {
    target = record.defaultTarget;
    cwd = record.defaultCwd;
  } else {
    const existing = ctx.host.history.list().find((entry) => entry.projectId === record.id && ctx.instances.targets.some(({ id }) => id === entry.target));
    if (!existing) throw new Error("The project has no configured default instance or session with a configured execution target.");
    target = existing.target;
    cwd = existing.cwd;
  }
  const created = await ctx.methods.createManagedSession({ target, ...(cwd ? { cwd } : {}), label, ...(membership ? { project: membership } : {}) }, async (manager) => {
    const automatic = ctx.host.config.session.automaticDefaults;
    let level = automatic.thinkingLevel;
    if (automatic.model !== undefined) {
      const model = await requireDefaultModel(ctx, automatic.model);
      manager.appendModelChange(model.provider, model.id);
      // With no model override Pi already resolves both manual defaults itself.
      level ??= ctx.methods.modelDefaultsGet().manual.thinkingLevel;
    }
    if (level !== undefined) manager.appendThinkingLevelChange(level);
  });
  const { sessionId, label: sessionName } = created.session;
  try {
    if (shouldSubscribe) ctx.methods.manageSubscription(actor, { action: "subscribe", sessionId });
  } catch (error) {
    throw new Error(`Session ${sessionId} was created but its subscription could not be saved: ${String(error)}. Inspect it before retrying.`, { cause: error });
  }
  try {
    await ctx.peerMessages.messaging.send(actor, { to: sessionId, message: body, expectReply: false });
  } catch (error) {
    if (shouldSubscribe) {
      try { ctx.methods.manageSubscription(actor, { action: "unsubscribe", sessionId }); }
      catch (rollback) {
        console.error(`[${new Date().toISOString()}] Gateway could not roll back handoff subscription for ${sessionId}: ${String(rollback)}`);
        throw new AggregateError([error, rollback], `Session ${sessionId} did not accept the handoff and its subscription could not be removed. Inspect it before retrying.`);
      }
    }
    throw new Error(`Session ${sessionId} was created but did not accept the handoff: ${String(error)}. Inspect it before retrying.`, { cause: error });
  }
  return { sessionId, sessionName, ...(shouldSubscribe ? { subscribed: true as const } : {}) };
}
