import type { DelegationPolicy } from "../../../src/gateway/wire/web-types.ts";

export const DELEGATION_LABEL = "委派档位";

/** A role without its own level: no delegation policy reaches its prompt. */
export const DELEGATION_UNSET = { name: "不注入", text: "不向该角色注入委派策略，默认专注自身切片" };

const BUILT_IN_ORDER: readonly string[] = ["gated", "restrained", "eager", "always", "triage"];

export function delegationOptions(policies: Readonly<Record<string, DelegationPolicy>>) {
  const builtIn = BUILT_IN_ORDER.filter((id) => Object.hasOwn(policies, id));
  const custom = Object.keys(policies).filter((id) => !BUILT_IN_ORDER.includes(id)).sort();
  return [...builtIn, ...custom].map((value) => {
    const policy = policies[value];
    const summary = policy ? compact(delegationDescription(policy), 36) : "";
    return { value, label: summary ? `${value} · ${summary}` : value };
  });
}

export function delegationDescription(policy: DelegationPolicy): string {
  const description = policy.description?.trim().replace(/\s+/g, " ");
  if (description) return description;
  return compact(policy.prompt.trim().replace(/\s+/g, " "), 120);
}

function compact(text: string, limit: number) {
  const chars = Array.from(text);
  return chars.length > limit ? `${chars.slice(0, limit - 1).join("").trimEnd()}…` : text;
}
