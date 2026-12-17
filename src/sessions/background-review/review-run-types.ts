import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { AgentSession, ModelRuntime } from "@earendil-works/pi-coding-agent";

export interface ReviewRunOptions {
  readonly session: AgentSession;
  readonly messages?: AgentSession["messages"];
  readonly modelRuntime: ModelRuntime;
  readonly label: string;
  readonly sessionId: string;
  readonly prompt: string;
  readonly tools: readonly AgentTool<any>[];
  readonly parentSignal?: AbortSignal;
  readonly onComplete?: () => void | Promise<void>;
  readonly onFinally?: () => void;
}

export interface RunningReview {
  readonly controller: AbortController;
  readonly completion: Promise<void>;
}
