import type { NativeCode } from "./native-code.ts";

type WireDetails = Record<string, unknown> & { reason?: NativeCode };

export class WireError extends Error {
  readonly code: string;
  readonly details?: WireDetails;
  constructor(code: string, message: string, details?: WireDetails) { super(message); this.code = code; this.details = details; }
}
