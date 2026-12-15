import { WireError } from "../../wire/create-error.ts";
import type { HttpOptions } from "../../../config/http/http-options.ts";

export interface HttpFlags {
  readonly host?: string;
  readonly port?: string;
  readonly ui?: boolean;
  readonly auth?: boolean;
  readonly "strict-port"?: boolean;
}

/** Flags win over the PRK_WEB_* environment, which wins over config.toml [http]. */
export function readHttpFlags(values: HttpFlags, config: HttpOptions) {
  const host = values.host ?? nonEmptyEnv("PRK_WEB_HOST") ?? config.host;
  const rawPort = values.port ?? nonEmptyEnv("PRK_WEB_PORT");
  const port = rawPort === undefined ? config.port : parsePort(rawPort);
  const ui = values.ui ?? parseEnvFlag("PRK_WEB_UI") ?? config.ui;
  const strictPort = values["strict-port"] ?? parseEnvFlag("PRK_WEB_STRICT_PORT") ?? config.strictPort;
  const authEnabled = values.auth ?? parseEnvFlag("PRK_WEB_AUTH") ?? config.auth.enabled;
  return { host, port, strictPort, http: { ...config, ui, strictPort, auth: { ...config.auth, enabled: authEnabled } } };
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
