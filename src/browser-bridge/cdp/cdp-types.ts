import type { Static } from "typebox";
import type { cdpCommandSchema } from "./parse-cdp-command.ts";

export type CdpCommand = Static<typeof cdpCommandSchema>;
export type CdpSend = (frame: Record<string, unknown>) => void;
export type CdpParams = Record<string, unknown>;

export class CdpError extends Error {
  constructor(message: string, code = -32602) {
    super(message);
    this.code = code;
  }

  readonly code: number;
}
