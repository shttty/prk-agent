import { t } from "../../i18n/assemble-i18n.ts";
import type { DelegationPolicy } from "../../../src/gateway/wire/web-types.ts";

export const delegationLabel = () => t("delegation.delegationConstants.label");

/** A role without its own level: no delegation policy reaches its prompt. */
export const DELEGATION_UNSET = { get name() { return t("delegation.delegationConstants.unset"); }, get text() { return t("delegation.delegationConstants.description"); } };

const BUILTIN = {
  gated: "delegation.builtin.gated",
  restrained: "delegation.builtin.restrained",
  eager: "delegation.builtin.eager",
  always: "delegation.builtin.always",
  triage: "delegation.builtin.triage",
} as const;
const BUILT_IN_ORDER = Object.keys(BUILTIN);

export function builtinDescription(id: string) {
  return Object.hasOwn(BUILTIN, id) ? t(BUILTIN[id as keyof typeof BUILTIN]) : undefined;
}

export function delegationOptions(policies: Readonly<Record<string, DelegationPolicy>>) {
  const builtIn = BUILT_IN_ORDER.filter((id) => Object.hasOwn(policies, id));
  const custom = Object.keys(policies).filter((id) => !BUILT_IN_ORDER.includes(id)).sort();
  return [...builtIn, ...custom].map((value) => {
    const policy = policies[value];
    const summary = policy ? compact(delegationDescription(policy, value), 36) : "";
    return { value, label: summary ? t("delegation.delegationConstants.option", { value, summary }) : value };
  });
}

export function delegationDescription(policy: DelegationPolicy, id = ""): string {
  const description = policy.description?.trim().replace(/\s+/g, " ");
  if (description) return description;
  return builtinDescription(id) ?? compact(policy.prompt.trim().replace(/\s+/g, " "), 120);
}

function compact(text: string, limit: number) {
  const chars = Array.from(text);
  return chars.length > limit ? `${chars.slice(0, limit - 1).join("").trimEnd()}…` : text;
}
