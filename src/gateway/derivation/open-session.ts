import { Buffer } from "node:buffer";
import type { SessionsGateway } from "../../plugins/sessions/gateway-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { isUserSession } from "./is-user-session.ts";

export async function openSession(ctx: HostContext, actor: string, { project, label, message }: Parameters<SessionsGateway["open"]>[0]) {
  const source = ctx.methods.storedSession(actor);
  if (!isUserSession(ctx, source)) throw new Error("A child session cannot open a top-level session. Hand the work to your parent.");
  const body = message.trim();
  if (!body || Buffer.byteLength(body, "utf8") > 16 * 1024 || body.length > ctx.host.config.session.maxMessageChars) throw new Error("Invalid handoff message: provide a non-empty body within the message limit (at most 16 KiB UTF-8).");
  const name = project?.trim();
  const membership = name === undefined || name === "main" ? undefined : ctx.host.history.projectNamed(name);
  if (project !== null && !membership) throw new Error("Choose an existing project by name or null for unclassified; main is not a handoff destination.");
  const existing = membership === undefined || source.projectId === membership.id ? source
    : ctx.host.history.list().find((entry) => entry.projectId === membership.id && ctx.instances.targets.some(({ id }) => id === entry.target));
  if (!existing) throw new Error("The project has no session with a configured execution target.");
  const created = await ctx.methods.createManagedSession({ target: existing.target, cwd: existing.cwd, label, ...(membership ? { project: membership } : {}) });
  const { sessionId, label: sessionName } = created.session;
  try {
    await ctx.peerMessages.messaging.send(actor, { to: sessionId, message: body, expectReply: false });
  } catch (error) {
    throw new Error(`Session ${sessionId} was created but did not accept the handoff: ${String(error)}. Inspect it before retrying.`, { cause: error });
  }
  return { sessionId, sessionName };
}
