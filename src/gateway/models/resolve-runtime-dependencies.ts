import type { PrkConfig } from "../../config/document/document-types.ts";
import type { SessionRuntimeDependencies } from "../../sessions/runtime/runtime-types.ts";
import { dirname } from "node:path";

export function sdkRuntimeDependencies(config: PrkConfig, agentDir: string, modelRuntime: SessionRuntimeDependencies["modelRuntime"]): SessionRuntimeDependencies {
  return {
    modelRuntime,
    cwd: dirname(agentDir),
    agentDir,
    sessionOptions: config.session,
    learningOptions: config.learning,
    terminalOptions: config.terminal,
    traceOptions: config.trace,
    codemodeOptions: config.codemode,
    targetCacheRoot: config.targetCacheRoot,
    limits: config.limits,
  };
}
