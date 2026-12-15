import type { HostContext } from "../host/host-state.ts";
import { WireError } from "../wire/create-error.ts";

export async function requireDefaultModel(ctx: HostContext, spec: string) {
  const runtime = await ctx.methods.sharedModelRuntime();
  const model = runtime.getAvailableSnapshot().find((entry) => `${entry.provider}/${entry.id}` === spec);
  if (!model) throw new WireError("INVALID_REQUEST", `默认模型 ${spec} 不可用。`, { reason: "default-model-unavailable", model: spec });
  return model;
}
