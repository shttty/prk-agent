import type { GatewayCommandContext } from "../command-state.ts";

/** HTTP first, so no request reaches a closing Gateway; the Gateway then closes its sessions and kernels. */
export function stop(ctx: GatewayCommandContext): void {
  void (async () => {
    try { await ctx.application?.close(); } catch { process.exitCode = 1; console.error("Web shutdown failed."); }
    try { await ctx.endpoint?.close(); } catch { process.exitCode = 1; console.error("Gateway owned shutdown failed."); }
  })();
}
