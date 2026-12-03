import { readNativeSessionState } from "../../history/read-native-session-state.ts";
import type { RuntimeContext } from "../runtime-state.ts";

export function selectModel(ctx: RuntimeContext, persisted: ReturnType<typeof readNativeSessionState>) {
  if (persisted.model === undefined) return ctx.dependencies.model;
  const model = ctx.dependencies.modelRuntime.getAvailableSnapshot().find((entry) => `${entry.provider}/${entry.id}` === persisted.model);
  if (model || ctx.dependencies.onModelFallback) return model;
  throw new Error(`Persisted session model ${JSON.stringify(persisted.model)} is unavailable.`);
}
