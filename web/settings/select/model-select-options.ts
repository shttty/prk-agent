import { t } from "../../i18n/assemble-i18n.ts";
import type { ModelOption } from "../subsessions/subsession-types.ts";
import type { SettingsSelectOption } from "./select-types.ts";

/** Build searchable model options: inherit-empty first, preserved custom saved value if unlisted, then catalog entries. */
export function modelSelectOptions(
  models: readonly ModelOption[],
  current: string,
  emptyLabel: string,
): SettingsSelectOption[] {
  const options: SettingsSelectOption[] = [{ value: "", label: emptyLabel }];
  if (current && !models.some((item) => item.value === current)) {
    options.push({ value: current, label: current, description: t("selectOptions.model.unavailable"), keywords: current });
  }
  for (const model of models) {
    const name = model.label || model.value;
    const label = model.provider ? `${name} · ${model.provider}` : name;
    const description = model.value !== name ? model.value : undefined;
    options.push({
      value: model.value,
      label,
      ...(description ? { description } : {}),
      keywords: [name, model.value, model.provider ?? ""].filter(Boolean).join(" "),
    });
  }
  return options;
}
