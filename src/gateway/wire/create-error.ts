import type { WireReason } from "./wire-reason.ts";

type WireDetails = Record<string, unknown> & { reason?: WireReason };

export class WireError extends Error {
  readonly code: string;
  readonly details?: WireDetails;
  constructor(code: string, message: string, details?: WireDetails) { super(message); this.code = code; this.details = details; }
}
