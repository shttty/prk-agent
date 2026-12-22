import { hasResourceKey } from "../../i18n/has-resource-key.ts";
import delegationText from "../../i18n/locales/zh-CN/delegation.ts";
import { t } from "../../i18n/assemble-i18n.ts";
import type { DelegationPolicy } from "../../../src/gateway/wire/web-types.ts";

export const delegationLabel = () => t("delegation.delegationConstants.label");

/** A role without its own level: no delegation policy reaches its prompt. */
export const DELEGATION_UNSET = { get name() { return t("delegation.delegationConstants.unset"); }, get text() { return t("delegation.delegationConstants.description"); } };

const BUILT_IN_ORDER = Object.keys(delegationText.builtin);

export function builtinDescription(id: string) {
  return hasResourceKey(delegationText.builtin, id) ? t(`delegation.builtin.${id}`) : undefined;
}

export function policiesForScope(policies: Readonly<Record<string, DelegationPolicy>>, scope: DelegationPolicy["scope"]) {
  return Object.fromEntries(Object.entries(policies).filter(([, policy]) => policy.scope === scope));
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
