import { Type } from "typebox";
import type { Static } from "typebox";

const exact = { additionalProperties: false };
const identity = Type.String({ minLength: 1 });
const positiveInteger = Type.Integer({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER });
const optionalName = Type.Optional(Type.String());
const optionalDebugConsole = Type.Optional(Type.Boolean());
const bridgeTab = Type.Object({
  targetId: identity,
  tabId: Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER }),
  sessionId: identity,
  url: Type.String(),
  title: Type.String(),
  shared: Type.Boolean(),
}, exact);
const cdpError = Type.Object({ code: Type.Optional(Type.Integer()), message: Type.String() }, exact);

export const extensionInboundSchema = Type.Union([
  Type.Object({ type: Type.Literal("hello"), name: optionalName, userAgent: Type.Optional(Type.String()), debugConsole: optionalDebugConsole, tabs: Type.Array(bridgeTab) }, exact),
  Type.Object({ type: Type.Literal("settingsUpdated"), name: optionalName, debugConsole: optionalDebugConsole }, exact),
  Type.Object({ type: Type.Literal("tabAttached"), tab: bridgeTab }, exact),
  Type.Object({ type: Type.Literal("tabUpdated"), tab: bridgeTab }, exact),
  Type.Object({ type: Type.Literal("tabDetached"), targetId: identity, sessionId: identity, reason: Type.Optional(Type.String()) }, exact),
  Type.Object({ type: Type.Literal("cdpResponse"), id: positiveInteger, result: Type.Optional(Type.Unknown()), error: Type.Optional(cdpError) }, exact),
  Type.Object({ type: Type.Literal("cdpEvent"), sessionId: identity, method: identity, params: Type.Optional(Type.Unknown()) }, exact),
  Type.Object({ type: Type.Literal("pong") }, exact),
]);

export type BridgeTabInfo = Static<typeof bridgeTab>;
export type ExtensionInbound = Static<typeof extensionInboundSchema>;
