import type { DelegationLevel } from "../../../src/gateway/wire/web-types.ts";
import { Select } from "@mantine/core";
import { Stack } from "@mantine/core";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import { DELEGATION_LABEL, DELEGATION_OPTIONS } from "../delegation/delegation-constants.ts";
import { DelegationHint } from "../delegation/DelegationHint.tsx";

/** Delegation level of this session (only rendered when the session reports `delegation`). A change calls native
 * action `delegation {level}` without a transcript card. */
type DelegationSettingProps = { level: DelegationLevel; disabled: boolean; actions: WorkbenchActions };

export function DelegationSetting({ level, disabled, actions }: DelegationSettingProps) {
  return <Stack gap={4}>
    <Select
      id="chat-delegation-select"
      label={DELEGATION_LABEL}
      size="sm"
      data={DELEGATION_OPTIONS}
      renderOption={({ option }) => <span data-delegation={option.value}>{option.label}</span>}
      value={level}
      onChange={(value) => { if (value && value !== level) void actions.executeNativeAction("delegation", { level: value }, { transcript: false }); }}
      disabled={disabled}
      allowDeselect={false}
      comboboxProps={{ withinPortal: true }}
    />
    <DelegationHint id="chat-delegation-hint" level={level} />
  </Stack>;
}
