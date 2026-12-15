import type { loadPrkConfig } from "../../../config/document/load-prk-config.ts";
import type { WebAuthState } from "../../../http/auth/auth-types.ts";
import { readHttpFlags, type HttpFlags } from "./read-http-flags.ts";

/** The HTTP API (and, unless --no-ui, the built Web UI) inside the Gateway process, as a client of its own socket. */
export async function startHttp(values: HttpFlags, socket: string, home: string, config: Awaited<ReturnType<typeof loadPrkConfig>>) {
  const { host, port, strictPort, http } = readHttpFlags(values, config.http);
  const { startWebApplication } = await import("../../../http/application/start-application.ts");
  const application = await startWebApplication({ socket, host, port, strictPort, home,
    artifacts: config.artifacts, gateway: config.gateway, http, limits: config.limits });
  const shifted = port > 0 && application.server.port !== port ? ` (requested port ${port} was busy)` : "";
  const modeNote = http.ui ? "" : " (API only, --no-ui)";
  console.error(`[${new Date().toISOString()}] Web ready at ${application.server.url}${shifted}${modeNote}.`);
  logAuthStartup(application.server.url, application.server.auth);
  return application;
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
