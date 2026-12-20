import type { ExecutionTargetFacts } from "../../config/execution-target/target-types.ts";
import type { Connection, RemoteInfo } from "@earendil-works/pi-env";

export type TargetConnectionInput = { readonly local: true } | {
  readonly local: false;
  readonly command: string;
};
export interface TargetEnvironmentLease {
  readonly connection: Connection;
  readonly info: RemoteInfo;
  readonly generation: string;
  readonly signal: AbortSignal;
  inspectPython(python: string, timeoutMs?: number): Promise<ExecutionTargetFacts>;
  retire(reason: Error): Promise<void>;
  release(): Promise<void>;
}
export interface TargetEnvironments {
  acquire(id: string): Promise<TargetEnvironmentLease>;
}
export interface TargetEnvironmentOptions {
  resolve(id: string): TargetConnectionInput;
  targetCacheRoot?: string;
  startupSignal?: AbortSignal;
  onEvent?: (id: string, event: Record<string, unknown>) => void;
  onLog?: (id: string, text: string) => void;
}
