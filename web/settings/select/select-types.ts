import type { SelectProps } from "@mantine/core";

export type SettingsSelectOption = {
  readonly value: string;
  readonly label: string;
  readonly description?: string;
  readonly keywords?: string;
  readonly mono?: boolean;
  readonly disabled?: boolean;
};

export type SettingsSelectProps = Omit<SelectProps, "data" | "value" | "defaultValue" | "onChange" | "renderOption" | "filter"> & {
  readonly options: readonly SettingsSelectOption[];
  readonly value: string;
  readonly onChange: (value: string) => void;
};
