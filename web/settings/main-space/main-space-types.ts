import type { DelegationLevel } from "../../../src/gateway/wire/web-types.ts";

export type MainSpaceDraft = {
  delegation: DelegationLevel;
  model: string;
  thinkingLevel: string;
  defaultCwd: string;
  capabilities: Record<string, boolean>;
  defaultSubscribe: boolean;
  instructions: string;
};
