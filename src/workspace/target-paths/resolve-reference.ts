import { posix } from "node:path";
import { WireError } from "../../gateway/wire/create-error.ts";
import { absolutePath } from "./absolute-path.ts";

export function resolveReference(cwd: string, home: string, token: string): { directory: string; fragment: string } {
  absolutePath(cwd);
  if (/[\\\p{Cc}]/u.test(token)) throw new WireError("INVALID_REQUEST", "Invalid reference path.", { reason: "invalid-path" });
  if (token === "~") return { directory: absolutePath(home), fragment: "" };
  const target = token.startsWith("~/") ? `${absolutePath(home)}${token.slice(1)}` : token;
  const slash = target.lastIndexOf("/");
  return { directory: posix.resolve(cwd, target.slice(0, slash + 1)), fragment: target.slice(slash + 1).toLocaleLowerCase() };
}
