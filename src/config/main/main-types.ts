import type { ThinkingLevel } from "@earendil-works/pi-agent-core";
import type { CapabilitySwitches } from "../capabilities/capability-types.ts";
import type { DelegationLevel } from "../session/delegation-levels.ts";

export interface MainSpaceConfig {
  readonly delegation?: DelegationLevel;
  readonly model?: string;
  readonly thinkingLevel?: ThinkingLevel;
  readonly defaultCwd?: string;
  readonly capabilities?: CapabilitySwitches;
  readonly defaultSubscribe?: boolean;
  readonly instructions?: string;
}

export interface ResolvedMainSpaceConfig extends MainSpaceConfig {
  readonly delegation: DelegationLevel;
  readonly defaultSubscribe: boolean;
}

export interface MainSpaceSettings {
  readonly main: ResolvedMainSpaceConfig;
  readonly defaults: {
    readonly delegation: DelegationLevel;
    readonly defaultSubscribe: boolean;
  };
}
