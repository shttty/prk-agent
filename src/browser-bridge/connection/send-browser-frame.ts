import { WebSocket } from "ws";
import { BRIDGE_LIMITS } from "../protocol/bridge-limits.ts";
import type { ExtensionOutbound } from "../protocol/outbound-types.ts";

export function sendBrowserFrame(socket: WebSocket, frame: ExtensionOutbound): void {
  if (socket.readyState !== WebSocket.OPEN) throw new Error("Browser bridge is disconnected.");
  const text = JSON.stringify(frame);
  if (socket.bufferedAmount + Buffer.byteLength(text) > BRIDGE_LIMITS.payloadBytes) {
    throw new Error("Browser bridge send buffer is full.");
  }
  socket.send(text);
}
