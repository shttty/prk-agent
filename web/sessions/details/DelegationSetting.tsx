import type { DelegationLevel, DelegationPolicy } from "../../../src/gateway/wire/web-types.ts";
import { Select } from "@mantine/core";
import { Stack } from "@mantine/core";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import { delegationLabel, delegationOptions } from "../delegation/delegation-constants.ts";
import { DelegationHint } from "../delegation/DelegationHint.tsx";

/** Delegation level of this session (only rendered when the session reports `delegation`). A change calls native
 * action `delegation {level}` without a transcript card. */
type DelegationSettingProps = {
  level: DelegationLevel;
  policies: Readonly<Record<string, DelegationPolicy>>;
  disabled: boolean;
  actions: WorkbenchActions;
};

export function DelegationSetting({ level, policies, disabled, actions }: DelegationSettingProps) {
  const current = Object.hasOwn(policies, level);
  const options = delegationOptions(policies);
  return <Stack gap={4}>
    <Select
      id="chat-delegation-select"
      label={delegationLabel()}
      size="sm"
      data={options}
      renderOption={({ option }) => <span data-delegation={option.value}>{option.label}</span>}
      value={current ? level : null}
      placeholder={current ? undefined : level}
      onChange={(value) => { if (value && value !== level) void actions.executeNativeAction("delegation", { level: value }, { transcript: false }); }}
      disabled={disabled || options.length === 0}
      allowDeselect={false}
      comboboxProps={{ withinPortal: true }}
    />
    <DelegationHint id="chat-delegation-hint" level={level} policies={policies} />
  </Stack>;
}
