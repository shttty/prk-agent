import { creationScope, type CreationScope } from "../../instance-environments/creation-scope.ts";
import type { AssetProgress } from "../../../target-channel/lease/lease-types.ts";
import { writeFrame } from "../../socket-channel/write-frame.ts";
import type { PeerContext, Respond } from "../connection/peer-state.ts";
import type { Request } from "../../wire/wire-types.ts";
import type { GatewaySessionHost } from "../../host/host-types.ts";
import type { RecoverSessionRequest } from "../../session-views/session-view-types.ts";

export async function dispatchRuntime(ctx: PeerContext, respond: Respond, request: Request): Promise<void> {
  const { id, method, params } = request;
  const { host } = ctx.listener;
      if (method === "createSession") {
        const input = params as unknown as Parameters<GatewaySessionHost["createSession"]>[0];
        if (input.main) { respond(id, await host.createSession(input)); return; }
        const target = input.target;
        const started = performance.now();
        let last: AssetProgress | undefined;
        let sentAt = 0;
        const scope: CreationScope = { target, onProgress: progress => {
          const now = performance.now();
          if (last?.sha256 === progress.sha256 && last.stage === progress.stage &&
              (progress.completed <= last.completed || now - sentAt < 250)) return;
          last = progress;
          sentAt = now;
          const { outputBytes } = ctx.listener.limits;
          writeFrame(ctx.socket, { v: 1, id, progress: { target, ...progress } }, outputBytes, outputBytes);
        } };
        let outcome = "failed";
        try {
          const created = await creationScope.run(scope, () => host.createSession(input));
          outcome = "created";
          respond(id, created);
        } finally {
          // Long-lived runtime resources may inherit the scope. Release the peer after the call.
          scope.onProgress = undefined;
          if (last || ctx.socket.destroyed) console.info(`[${new Date().toISOString()}] Gateway createSession ${id} ${JSON.stringify({ target, outcome, elapsedMs: Math.round(performance.now() - started), last })}`);
        }
        return;
      }
      if (method === "wakeSession") {
        respond(id, await host.wakeSession(params.sessionId as string)); return;
      }
      if (method === "recoverSession") {
        const { sessionId: _sessionId, ...recovery } = params;
        respond(id, await host.recoverSession(params.sessionId as string, recovery as unknown as RecoverSessionRequest)); return;
      }
      if (method === "kernelClear" || method === "kernelRestart") {
        respond(id, await host[method](params.sessionId as string)); return;
      }
      if (method === "monitorFocus") { respond(id, host.monitorFocus(params.sessionId as string, params.open as boolean)); return; }
      if (method === "monitorHistory") { respond(id, host.monitorHistory(params.sessionId as string)); return; }
      if (method === "monitorDiff") { respond(id, await host.monitorDiff(params.sessionId as string, params.path as string)); return; }
}
