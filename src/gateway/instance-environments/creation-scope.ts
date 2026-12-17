import { AsyncLocalStorage } from "node:async_hooks";
import type { AssetProgress } from "../../target-channel/lease/lease-types.ts";

// Both the initial preflight and runtime initialization await ensureEnvironment.
export interface CreationScope {
  target: string;
  onProgress?: (progress: AssetProgress) => void;
}
export const creationScope = new AsyncLocalStorage<CreationScope>();
