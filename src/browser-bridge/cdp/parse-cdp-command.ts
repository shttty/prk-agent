import { Type } from "typebox";
import { Value } from "typebox/value";
import type { CdpCommand } from "./cdp-types.ts";

export const cdpCommandSchema = Type.Object({
  id: Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER }),
  method: Type.String({ minLength: 1 }),
  params: Type.Optional(Type.Record(Type.String(), Type.Unknown())),
  sessionId: Type.Optional(Type.String({ minLength: 1 })),
}, { additionalProperties: false });

export function parseCdpCommand(text: string): CdpCommand | undefined {
  try {
    const command: unknown = JSON.parse(text);
    return Value.Check(cdpCommandSchema, command) ? command : undefined;
  } catch {
    return undefined;
  }
}
