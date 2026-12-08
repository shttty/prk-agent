import type { AgentSession, ModelRuntime, Skill } from "@earendil-works/pi-coding-agent";
import type { SkillLibrary, SkillLibraryEntry } from "../skill-library/skill-types.ts";
import type { ToolLibrary } from "../../codemode/tool-library/assemble-tool-library.ts";
import type { ToolLibraryEntry } from "../../codemode/tool-library/library-types.ts";
import type { RunningReview } from "../background-review/review-run-types.ts";

export interface LearningScope {
  readonly sessionId: string;
  readonly instance: string;
  readonly project?: string;
  readonly derived: boolean;
}

export interface LearningReviewCapabilities {
  skillEnabled(): boolean;
  skillReadEnabled(): boolean;
  toolEnabled(): boolean;
  skills(): readonly Skill[];
  reservedToolNames(): readonly string[];
}

export interface LearningReviewOptions {
  readonly toolCalls: number;
  readonly reviewOnResult: boolean;
  readonly detachedSignal?: AbortSignal;
}

export type LearningChange =
  | { readonly kind: "skill"; readonly action: "create" | "patch" | "write_file"; readonly name: string; readonly scope: string; readonly status: SkillLibraryEntry["status"] }
  | { readonly kind: "tool"; readonly name: string; readonly version: number; readonly status: ToolLibraryEntry["status"] };

export interface LearningReview {
  saved(): void;
  resultSubmitted(): void;
  close(): Promise<void>;
}

export interface LearningReviewContext {
  readonly session: AgentSession;
  readonly modelRuntime: ModelRuntime;
  readonly skillLibrary: SkillLibrary | undefined;
  readonly toolLibrary: ToolLibrary | undefined;
  readonly scope: LearningScope;
  readonly capabilities: LearningReviewCapabilities;
  readonly options: LearningReviewOptions;
  toolCalls: number;
  reviewed: boolean;
  pendingResultReview: boolean;
  closed: boolean;
  running?: RunningReview & { readonly detached: boolean };
}
