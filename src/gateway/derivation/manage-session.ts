import type { HostContext } from "../host/host-state.ts";
import type { GatewaySessionHost } from "../host/host-types.ts";
import { WireError } from "../wire/create-error.ts";

export async function manageSession(ctx: HostContext, sessionId: Parameters<GatewaySessionHost["manageSession"]>[0], request: Parameters<GatewaySessionHost["manageSession"]>[1]): ReturnType<GatewaySessionHost["manageSession"]> {
      if (request.action === "transfer" && ctx.methods.isMainSession(request.owner)) {
        throw new WireError("INVALID_REQUEST", "A main session cannot own children.");
      }
      await ctx.methods.runtimeChange(() => ctx.derivation.derivation.manage(sessionId, request));
      return { ok: true };
    }
