import type { PeerContext, Respond } from "../connection/peer-state.ts";
import type { Listener } from "../../../workspace/terminals/terminals-types.ts";
import type { Request } from "../../wire/wire-types.ts";
import { writeFrame } from "../../socket-channel/write-frame.ts";

export async function dispatchTerminals(ctx: PeerContext, respond: Respond, request: Request): Promise<void> {
  const { id, method, params } = request;
  const { host, limits } = ctx.listener;
  const { socket } = ctx;
  ctx.terminal?.unsubscribe();
  ctx.terminal = undefined;
  if (method === "unsubscribeTerminal") {
    respond(id, { unsubscribed: true });
    return;
  }
  const name = params.name as string, sessionId = params.sessionId as string;
  const listener: Listener = (terminal) => {
    writeFrame(socket, { v: 1, sessionId, name, terminal }, limits.outputBytes, limits.outputBytes);
  };
  const { snapshot, unsubscribe } = host.subscribeTerminal(sessionId, name, listener);
  if (respond(id, snapshot) && !socket.destroyed) ctx.terminal = { listener, unsubscribe };
  else unsubscribe();
}
