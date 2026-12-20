import { SERVICE_TIERS } from "../../../sessions/session-settings/speed-level.ts";
import { parseCapabilitySwitches } from "../../capabilities/parse-switches.ts";
import { parseModelDefaults } from "../../session/parse-model-defaults.ts";
import { MIN_GENERATED_ID_CHARS } from "./document-constants.ts";
import type { DelegationPolicy } from "../../session/delegation-levels.ts";
import { FILE_CHUNK_BYTES_MAX } from "../../workspace/workspace-options.ts";

export function groupOptions<T extends object>(name: string, value: unknown, defaults: T, delegationPolicies?: Readonly<Record<string, DelegationPolicy>>): T {
  if (value === undefined) return { ...defaults };
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`Invalid PRK configuration: ${name} must be an object.`);
  const merged = { ...defaults };
  for (const [key, option] of Object.entries(value)) {
    if (!Object.hasOwn(defaults, key)) throw new Error(`Invalid PRK configuration: unsupported ${name}.${key}.`);
    const field = `${name}.${key}`;
    const original = defaults[key as keyof T];
    if (field === "session.automaticDefaults") {
      Object.assign(merged, { automaticDefaults: parseModelDefaults(option) });
      continue;
    }
    if (field === "session.capabilities") {
      Object.assign(merged, { capabilities: parseCapabilitySwitches(option) });
      continue;
    }
    if (field === "session.delegation" && delegationPolicies) {
      if (typeof option !== "string" || delegationPolicies[option]?.scope !== "session") throw new Error("Invalid PRK configuration: session.delegation must reference a configured delegation policy with scope session.");
    } else if (field === "remoteHost.nodeArgs" || field === "remoteHost.bunArgs") {
      if (!Array.isArray(option) || option.some((arg) => typeof arg !== "string" || arg.includes("\0"))) {
        throw new Error(`Invalid PRK configuration: ${field} must be an array of strings without NUL.`);
      }
    } else if (typeof original === "number") {
      const port = key === "port";
      const zero = key === "port" || field === "http.streamTimeoutMs" || field === "session.askTimeoutMs" || field === "session.shakeKeepTokens" || field === "remoteHost.memorySwapMax" || field === "codemode.inlineBudget";
      const max = port ? 65_535 : field === "workspace.fileChunkBytes" ? FILE_CHUNK_BYTES_MAX : field === "limits.socketPathBytes" ? 100 : field === "monitor.memoryAlertPercent" ? 100 : key.endsWith("Ms") ? 2_147_483_647 : Number.MAX_SAFE_INTEGER;
      const min = field === "namespace.maxChars" ? JSON.stringify({ variables: [], added: [], modified: [], deleted: [], truncated: false }).length
        : name === "limits" ? MIN_GENERATED_ID_CHARS[key as keyof typeof MIN_GENERATED_ID_CHARS] ?? 1 : zero ? 0 : 1;
      if (typeof option !== "number" || !Number.isSafeInteger(option) || option < min || option > max) {
        throw new Error(`Invalid PRK configuration: ${field} must be a safe integer from ${min} to ${max}.`);
      }
    } else if (typeof original === "boolean") {
      if (typeof option !== "boolean") throw new Error(`Invalid PRK configuration: ${field} must be a boolean.`);
    } else {
      const choices: readonly string[] | undefined = key === "defaultSendMode" ? ["auto", "plain"]
        : key === "defaultDerivedLifecycle" ? ["temporary", "persistent"]
        : key === "workerTools" ? ["code", "direct"]
        : field === "session.defaultSpeed" ? Object.keys(SERVICE_TIERS)
        : field === "remoteHost.runtime" ? ["bun", "node"]
        : key === "defaultExportFormat" ? ["jsonl", "html"] : undefined;
      if (typeof option !== "string" || (choices && !choices.includes(option))) {
        throw new Error(`Invalid PRK configuration: ${field} must be ${choices ? choices.join(" or ") : "a string"}.`);
      }
    }
    Object.assign(merged, { [key]: option });
  }
  return merged;
}
