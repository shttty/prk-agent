import { BRIDGE_LIMITS } from "./protocol/bridge-limits.ts";

export function normalizeBrowserName(value: string): string | undefined {
  if (/[\p{Cc}\uFFFD]/u.test(value)) return;
  const name = value.trim();
  if (name.length > 0 && name.length <= BRIDGE_LIMITS.nameChars) return name;
}
