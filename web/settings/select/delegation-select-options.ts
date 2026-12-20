import { t } from "../../i18n/assemble-i18n.ts";
import type { DelegationPolicy } from "../../../src/gateway/wire/web-types.ts";
import { DELEGATION_UNSET, delegationDescription, delegationOptions } from "../../sessions/delegation/delegation-constants.ts";
import type { SettingsSelectOption } from "./select-types.ts";

type DelegationSelectChoices = {
  readonly policies: Readonly<Record<string, DelegationPolicy>>;
  readonly current?: string;
  readonly allowUnset?: boolean;
};

/** Build layered settings options for delegation levels: short ID in the field, full description in the menu. */
export function delegationSelectOptions({ policies, current, allowUnset = false }: DelegationSelectChoices): SettingsSelectOption[] {
  const list: SettingsSelectOption[] = [];
  if (allowUnset) {
    list.push({ value: "", label: DELEGATION_UNSET.name, description: DELEGATION_UNSET.text });
  }
  const seen = new Set<string>(allowUnset ? [""] : []);
  for (const { value } of delegationOptions(policies)) {
    const policy = policies[value];
    if (!policy) continue;
    seen.add(value);
    list.push({ value, label: value, description: delegationDescription(policy, value), mono: true });
  }
  if (current && !seen.has(current)) {
    list.push({ value: current, label: current, description: t("selectOptions.delegation.unavailable"), disabled: true, mono: true });
  }
  return list;
}
