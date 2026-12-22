import { object } from "../../gateway/wire/is-record.ts";
import { isCapabilitySwitches } from "../capabilities/is-capability-switches.ts";
import type { CapabilitySwitches } from "../capabilities/capability-types.ts";
import { parseModel } from "../derivation/models/parse-model.ts";
import { parseThinkingLevel } from "../derivation/models/parse-thinking-level.ts";
import { isAbsoluteCwd } from "../execution-target/is-absolute-cwd.ts";
import { DEFAULT_LIMITS_OPTIONS, type LimitsOptions } from "../limits/limits-options.ts";
import { DEFAULT_MAIN_DELEGATION_LEVEL, type DelegationPolicy } from "../session/delegation-levels.ts";
import type { ResolvedMainSpaceConfig } from "./main-types.ts";

function invalid(detail: string): never {
  throw new Error(`Invalid PRK configuration: ${detail}.`);
}

export function parseMainConfig(
  value: unknown,
  policies: Readonly<Record<string, DelegationPolicy>>,
  limits: LimitsOptions = DEFAULT_LIMITS_OPTIONS,
): ResolvedMainSpaceConfig {
  if (value === undefined) {
    return Object.freeze({ delegation: DEFAULT_MAIN_DELEGATION_LEVEL, defaultSubscribe: false });
  }
  if (!object(value)) invalid("main must be an object");
  const allowed: Record<string, true> = {
    delegation: true, model: true, thinkingLevel: true, defaultCwd: true,
    capabilities: true, defaultSubscribe: true, instructions: true,
  };
  if (Object.keys(value).some((key) => allowed[key] !== true)) {
    invalid("main contains an unsupported field");
  }
  const delegation = value.delegation === undefined ? DEFAULT_MAIN_DELEGATION_LEVEL : value.delegation;
  if (typeof delegation !== "string" || policies[delegation]?.scope !== "main") {
    invalid("main.delegation must reference a configured delegation policy with scope main");
  }
  if (value.defaultCwd !== undefined) {
    if (typeof value.defaultCwd !== "string" || value.defaultCwd.trim().length === 0
      || value.defaultCwd.length > limits.cwdChars || value.defaultCwd.includes("\0")
      || /\p{Cc}/u.test(value.defaultCwd) || !isAbsoluteCwd(value.defaultCwd)) {
      invalid("main.defaultCwd must be an absolute path without control characters");
    }
  }
  if (value.capabilities !== undefined && !isCapabilitySwitches(value.capabilities)) {
    invalid("main.capabilities must map capability IDs to booleans; local tools use session.localTools");
  }
  if (value.defaultSubscribe !== undefined && typeof value.defaultSubscribe !== "boolean") {
    invalid("main.defaultSubscribe must be a boolean");
  }
  if (value.instructions !== undefined && typeof value.instructions !== "string") {
    invalid("main.instructions must be a string");
  }
  const capabilities = value.capabilities as CapabilitySwitches | undefined;
  return Object.freeze({
    delegation,
    defaultSubscribe: value.defaultSubscribe ?? false,
    ...(value.model === undefined ? {} : { model: parseModel(value.model, "main.model") }),
    ...(value.thinkingLevel === undefined ? {} : { thinkingLevel: parseThinkingLevel(value.thinkingLevel, "main.thinkingLevel") }),
    ...(value.defaultCwd === undefined ? {} : { defaultCwd: value.defaultCwd }),
    ...(capabilities && Object.keys(capabilities).length > 0 ? { capabilities: Object.freeze({ ...capabilities }) } : {}),
    ...(value.instructions === undefined || value.instructions.length === 0 ? {} : { instructions: value.instructions }),
  });
}
