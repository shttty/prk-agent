import type { AssetProgress } from "../lease/lease-types.ts";
import type { Reply } from "./link-state.ts";

export interface RuntimeLink {
  start(command: string, signal: AbortSignal): Promise<void>;
  request(mod: string, op: string, args?: Record<string, unknown>, signal?: AbortSignal, timeoutMs?: number, onProgress?: (progress: AssetProgress) => void): Promise<Reply>;
  close(): Promise<void>;
}
