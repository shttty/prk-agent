import { parseArgs } from "node:util";
import { WireError } from "../../wire/create-error.ts";
import { loadPrkConfig } from "../../../config/document/load-prk-config.ts";
import { resolvePrkHome } from "../../../config/home/resolve-prk-home.ts";
import type { WebAuthState } from "../../../http/auth/auth-types.ts";
import type { WebCommandContext } from "../command-state.ts";
import { stop as stopWeb } from "./stop.ts";

export async function web(args: string[]): Promise<void> {
  const { values } = parseArgs({
    args,
    allowNegative: true,
    options: {
      home: { type: "string" },
      socket: { type: "string" },
      host: { type: "string" },
      port: { type: "string" },
      ui: { type: "boolean" },
      auth: { type: "boolean" },
      "strict-port": { type: "boolean" },
    },
  });
  const home = resolvePrkHome(values.home);
  const config = await loadPrkConfig(home);
  const host = values.host ?? nonEmptyEnv("PRK_WEB_HOST") ?? config.http.host;
  const rawPort = values.port ?? nonEmptyEnv("PRK_WEB_PORT");
  const port = rawPort === undefined ? config.http.port : parsePort(rawPort);
  const ui = values.ui ?? parseEnvFlag("PRK_WEB_UI") ?? config.http.ui;
  const strictPort = values["strict-port"] ?? parseEnvFlag("PRK_WEB_STRICT_PORT") ?? config.http.strictPort;
  const authEnabled = values.auth ?? parseEnvFlag("PRK_WEB_AUTH") ?? config.http.auth.enabled;
  const http = { ...config.http, ui, strictPort, auth: { ...config.http.auth, enabled: authEnabled } };
  const { startWebApplication } = await import("../../../http/application/start-application.ts");
  const application = await startWebApplication({
    socket: values.socket ?? config.gateway.socketPath,
    host,
    port,
    strictPort,
    home,
    artifacts: config.artifacts,
    gateway: config.gateway,
    http,
    limits: config.limits,
  });
  const ctx: WebCommandContext = { application };
  const stop = () => stopWeb(ctx);
  process.on("SIGINT", stop); process.on("SIGTERM", stop);
  try {
    const shifted = port > 0 && application.server.port !== port ? ` (requested port ${port} was busy)` : "";
    const modeNote = ui ? "" : " (API only, --no-ui)";
    console.error(`[${new Date().toISOString()}] Web ready at ${application.server.url}${shifted}${modeNote}; Gateway owns the sessions.`);
    logAuthStartup(application.server.url, application.server.auth);
    await application.closed;
  } finally {
    process.removeListener("SIGINT", stop); process.removeListener("SIGTERM", stop);
    await application.close();
  }
}

function nonEmptyEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function parsePort(raw: string): number {
  if (!/^\d+$/u.test(raw)) throw new WireError("CLI_ERROR", "Web port must be an integer from 0 to 65535.");
  const port = Number(raw);
  if (!Number.isSafeInteger(port) || port < 0 || port > 65_535) throw new WireError("CLI_ERROR", "Web port must be an integer from 0 to 65535.");
  return port;
}

function parseEnvFlag(name: string): boolean | undefined {
  const value = nonEmptyEnv(name)?.toLowerCase();
  if (value === undefined) return undefined;
  if (value === "1" || value === "true") return true;
  if (value === "0" || value === "false") return false;
  throw new WireError("CLI_ERROR", `${name} must be 1/0 or true/false.`);
}

function logAuthStartup(url: string, auth: WebAuthState): void {
  const stamp = new Date().toISOString();
  if (!auth.enabled) {
    console.error(`[${stamp}] Web auth disabled.`);
    return;
  }
  if (auth.mode === "persistent") {
    console.error(`[${stamp}] Web auth login: ${url}/?token=${auth.token} (saved to ${auth.tokenPath})`);
    return;
  }
  if (auth.mode === "rotate") {
    console.error(`[${stamp}] Web auth login (rotated on start): ${url}/?token=${auth.token}`);
    return;
  }
  console.error(`[${stamp}] Web auth enabled (configured token in config.toml); open ${url}/ to log in.`);
}
