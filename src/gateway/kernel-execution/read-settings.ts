import type { HostContext } from "../host/host-state.ts";
import type { KernelExecutionSettings } from "../../config/kernel/kernel-options.ts";

export function kernelExecutionGet(ctx: HostContext): KernelExecutionSettings {
  const { asyncExecution, defaultCellMode } = ctx.host.config.kernel;
  return { asyncExecution, defaultCellMode };
}
