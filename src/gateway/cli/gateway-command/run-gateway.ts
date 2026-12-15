import { parseArgs } from "node:util";
import { resolve } from "node:path";
import { loadPrkConfig } from "../../../config/document/load-prk-config.ts";
import { resolvePrkHome } from "../../../config/home/resolve-prk-home.ts";
import type { GatewayCommandContext } from "../command-state.ts";
import { startHttp } from "./start-http.ts";
import { stop as stopGateway } from "./stop.ts";

export async function gateway(args: string[]): Promise<void> {
  const { values } = parseArgs({ args, allowNegative: true, options: {
    socket: { type: "string" },
    home: { type: "string" }, extension: { type: "string", multiple: true },
    "no-skills": { type: "boolean" },
    http: { type: "boolean" }, ui: { type: "boolean" }, auth: { type: "boolean" },
    host: { type: "string" }, port: { type: "string" }, "strict-port": { type: "boolean" },
  } });
  const home = resolvePrkHome(values.home);
  const config = await loadPrkConfig(home);
  const socket = values.socket ?? config.gateway.socketPath;
  // Lazy imports: attach never initializes SDK resources, providers or an Agent.
  const { createGatewayHost } = await import("../../host/start-host.ts");
  const { startGateway } = await import("../../socket-server/start-listener.ts");
  const host = await createGatewayHost({
    cwd: process.cwd(),
    home, config,
    serveMetrics: true,
    ...(values.extension ? { extensionPaths: values.extension.map((path) => resolve(path)) } : {}),
    ...(values["no-skills"] ? { noSkills: true } : {}),
  });
  const ctx: GatewayCommandContext = { endpoint: undefined, application: undefined };
  const stop = () => stopGateway(ctx);
  try {
    ctx.endpoint = await startGateway(host, socket, config.gateway, config.limits);
    process.on("SIGINT", stop); process.on("SIGTERM", stop);
    console.error(`[${new Date().toISOString()}] Gateway ready; owns sessions on private local transport v1.`);
    if (values.http !== false) ctx.application = await startHttp(values, socket, home, config);
    // Either side ending (attach shutdown, a listener failure) ends the process; stop closes both in order.
    await Promise.race([ctx.endpoint.closed, ...(ctx.application ? [ctx.application.closed] : [])]);
  } finally {
    process.removeListener("SIGINT", stop); process.removeListener("SIGTERM", stop);
    try { await ctx.application?.close(); } finally { await (ctx.endpoint ? ctx.endpoint.close() : host.close()); }
  }
}
