import type { SessionsGateway } from "../../plugins/sessions/gateway-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { readSessionIdentity } from "./read-session-identity.ts";
import { readSpaceStatus } from "./read-space-status.ts";
import { readToolForModel } from "./read-tool-for-model.ts";
import { readPeerRoster } from "./read-peer-roster.ts";
import { listSessions } from "./list-sessions.ts";
import { readSpawnableRoles } from "./read-spawnable-roles.ts";
import { openSession } from "./open-session.ts";
import { isUserSession } from "./is-user-session.ts";
import { bindWorkbenchAdmin } from "./bind-workbench-admin.ts";

export function createSessionsPluginGateway(ctx: HostContext, sessionId?: string): SessionsGateway {
  const derivation = ctx.derivation.derivation;
  const requireSession = () => {
    if (sessionId === undefined) throw new Error("Session operations require a session context.");
    return sessionId;
  };
  return {
    schemas: ctx.derivation.derivationSchemas,
    ...(sessionId !== undefined && ctx.methods.isMainSession(sessionId) ? { workbenchAdmin: bindWorkbenchAdmin(ctx, sessionId) } : {}),
    sessionOptions: ctx.host.config.session,
    spaceStatus: (target) => readSpaceStatus(ctx, target),
    spawn: (request) => derivation.spawn(requireSession(), request),
    submit: (summary, artifacts, output) => derivation.submit(requireSession(), summary, artifacts, output),
    destroy: (child) => derivation.destroyByAgent(requireSession(), child),
    transfer: (child, to) => derivation.transfer(requireSession(), child, to),
    accept: (child) => derivation.acceptTransfer(requireSession(), child),
    setProject: (session, project) => ctx.methods.manageProject(requireSession(), session, project),
    readTool: (request) => readToolForModel(ctx, requireSession(), request),
    readPeerRoster: () => sessionId === undefined ? undefined : readPeerRoster(ctx, sessionId),
    list: (request) => listSessions(ctx, requireSession(), request),
    send: (request) => ctx.peerMessages.messaging.send(requireSession(), request),
    subscribe: (request) => ctx.methods.manageSubscription(requireSession(), request),
    open: (request) => openSession(ctx, requireSession(), request),
    isMain: () => sessionId !== undefined && ctx.methods.isMainSession(sessionId),
    isUserSession: () => sessionId === undefined || isUserSession(ctx, ctx.methods.storedSession(sessionId)),
    entrySend: (entry, text) => ctx.methods.entrySend(requireSession(), entry, text),
    identity: () => sessionId === undefined ? undefined : readSessionIdentity(ctx, sessionId),
    delegationSettings: () => ({
      delegation: sessionId !== undefined && ctx.methods.isMainSession(sessionId) ? ctx.host.config.main.delegation : ctx.host.config.session.delegation,
      delegationPolicies: ctx.derivation.derivationConfig.delegationPolicies,
    }),
    spawnableRoles: () => sessionId === undefined ? [] : readSpawnableRoles(ctx, sessionId),
    mainInstructions: () => ctx.host.config.main.instructions,
  };
}
