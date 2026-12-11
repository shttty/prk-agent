import { randomBytes, randomUUID } from "node:crypto";
import { chmod, link, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { HttpAuthOptions } from "../../config/http/http-options.ts";
import { prkPaths } from "../../config/home/resolve-prk-paths.ts";
import { AUTH_TOKEN_MAX_CHARS } from "./auth-constants.ts";
import type { WebAuthState } from "./auth-types.ts";
import { deriveCookieValue } from "./derive-cookie-value.ts";

export async function resolveAuthState(home: string, options: HttpAuthOptions): Promise<WebAuthState> {
  if (!options.enabled) return { enabled: false, mode: "disabled" };
  if (options.rotateOnStart) {
    const token = randomBytes(32).toString("hex");
    return { enabled: true, mode: "rotate", token, cookieValue: deriveCookieValue(token), persistentCookie: false };
  }
  if (options.token !== undefined) {
    return { enabled: true, mode: "static", token: options.token, cookieValue: deriveCookieValue(options.token), persistentCookie: true };
  }
  const tokenPath = prkPaths(home).webTokenPath;
  const token = await loadOrCreatePersistentToken(tokenPath);
  return { enabled: true, mode: "persistent", token, cookieValue: deriveCookieValue(token), persistentCookie: true, tokenPath };
}

async function loadOrCreatePersistentToken(tokenPath: string): Promise<string> {
  const existing = await readTokenFile(tokenPath);
  if (existing !== undefined) return existing;
  const generated = randomBytes(32).toString("hex");
  const temporary = `${tokenPath}.${process.pid}.${randomUUID()}.tmp`;
  await mkdir(dirname(tokenPath), { recursive: true });
  try {
    await writeFile(temporary, `${generated}\n`, { encoding: "utf8", flag: "wx", mode: 0o600 });
    await chmod(temporary, 0o600);
    try {
      await link(temporary, tokenPath);
      return generated;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const winner = await readTokenFile(tokenPath);
      if (winner === undefined) throw error;
      return winner;
    }
  } finally {
    try { await unlink(temporary); } catch { /* temporary already moved or absent */ }
  }
}

async function readTokenFile(tokenPath: string): Promise<string | undefined> {
  let raw: string;
  try {
    raw = await readFile(tokenPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
  const token = raw.replace(/[\r\n]+$/u, "");
  if (token.length === 0 || token.length > AUTH_TOKEN_MAX_CHARS || token.trim() !== token || /\p{Cc}/u.test(token)) {
    throw new Error(`Invalid PRK web auth token file at ${tokenPath}; fix or remove it before starting.`);
  }
  return token;
}
