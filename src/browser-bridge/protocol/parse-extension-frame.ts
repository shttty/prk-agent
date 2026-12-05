import { Value } from "typebox/value";
import { extensionInboundSchema } from "./inbound-schema.ts";
import type { ExtensionInbound } from "./inbound-schema.ts";
import { normalizeBrowserName } from "../normalize-browser-name.ts";

export function parseExtensionFrame(text: string): ExtensionInbound | undefined {
  let message: unknown;
  try { message = JSON.parse(text); }
  catch { return; }
  if (!Value.Check(extensionInboundSchema, message)) return;
  if ((message.type === "hello" || message.type === "settingsUpdated") && message.name !== undefined) {
    const name = normalizeBrowserName(message.name);
    if (name === undefined) return;
    message.name = name;
  }
  if (message.type === "hello" && new Set(message.tabs.map((tab) => tab.targetId)).size !== message.tabs.length) return;
  if (message.type === "cdpResponse" && message.error !== undefined && message.result !== undefined) return;
  return message;
}
