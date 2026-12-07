import { isAbsolute, normalize, resolve } from "node:path";

export function resolveArgumentPath(args, cwd) {
  if (typeof args?.path !== "string" || !args.path) return undefined;
  return !isAbsolute(args.path) && typeof cwd === "string" && isAbsolute(cwd) ? resolve(cwd, args.path) : normalize(args.path);
}
