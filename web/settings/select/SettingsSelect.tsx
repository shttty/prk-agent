import { useBackToClose } from "../../design-system/overlay/use-back-to-close.ts";
import { useMemo, useState, type FocusEvent, type MouseEvent } from "react";
import { Select, type OptionsFilter } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { filterSelectOptions } from "./filter-select-options.ts";
import type { SettingsSelectOption, SettingsSelectProps } from "./select-types.ts";
import { useSettingsEscapeHold } from "./use-settings-escape-hold.ts";
import "./settings-select.css";

/** Themed Mantine Select for settings forms: handles empty inheritance values, custom saved values, layered descriptions, search and Escape hold. */
export function SettingsSelect({
  options,
  value,
  onChange,
  searchable = false,
  classNames,
  comboboxProps,
  maxDropdownHeight,
  onDropdownOpen,
  onDropdownClose,
  onFocus,
  onClick,
  ...rest
}: SettingsSelectProps) {
  const [opened, setOpened] = useState(false);
  useSettingsEscapeHold(opened);
  useBackToClose(opened, () => { setOpened(false); onDropdownClose?.(); }, true);

  const { data, byValue, selectedLabel, hasDescriptions } = useMemo(() => {
    const byValue = new Map<string, SettingsSelectOption>();
    for (const option of options) {
      if (!byValue.has(option.value)) byValue.set(option.value, option);
    }
    if (value && !byValue.has(value)) byValue.set(value, { value, label: value });
    const data = [...byValue.values()];
    const hasDescriptions = data.some((item) => Boolean(item.description));
    return { data, byValue, selectedLabel: byValue.get(value)?.label ?? "", hasDescriptions };
  }, [options, value]);

  const filter: OptionsFilter | undefined = searchable
    ? ({ options: items, search }) => filterSelectOptions(items, search, byValue)
    : undefined;

  const selectForSearch = (target: HTMLInputElement) => {
    if (searchable && target.value === selectedLabel && target.value.length > 0) target.select();
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    selectForSearch(event.currentTarget);
    onFocus?.(event);
  };

  const handleClick = (event: MouseEvent<HTMLInputElement>) => {
    selectForSearch(event.currentTarget);
    onClick?.(event);
  };

  const dropdownBase = hasDescriptions ? "pi-settings-select-dropdown is-layered" : "pi-settings-select-dropdown";
  const mergedClassNames = typeof classNames === "object" && classNames !== null
    ? {
        ...classNames,
        root: ["pi-settings-select-root", classNames.root].filter(Boolean).join(" "),
        input: ["pi-settings-select-input", classNames.input].filter(Boolean).join(" "),
        dropdown: [dropdownBase, classNames.dropdown].filter(Boolean).join(" "),
        option: ["pi-settings-select-option", classNames.option].filter(Boolean).join(" "),
      }
    : {
        root: "pi-settings-select-root",
        input: "pi-settings-select-input",
        dropdown: dropdownBase,
        option: "pi-settings-select-option",
      };

  return <Select
    {...rest}
    dropdownOpened={rest.dropdownOpened ?? opened}
    data={data}
    value={byValue.has(value) ? value : null}
    data-value={value}
    searchable={searchable}
    filter={filter}
    allowDeselect={false}
    withCheckIcon
    checkIconPosition="right"
    maxDropdownHeight={maxDropdownHeight ?? (hasDescriptions ? 340 : 280)}
    classNames={mergedClassNames}
    comboboxProps={{
      withinPortal: true,
      zIndex: 400,
      shadow: "md",
      position: "bottom-start",
      middlewares: { flip: true, shift: true },
      ...comboboxProps,
    }}
    onDropdownOpen={() => { setOpened(true); onDropdownOpen?.(); }}
    onDropdownClose={() => { setOpened(false); onDropdownClose?.(); }}
    onFocus={handleFocus}
    onClick={handleClick}
    onChange={(next) => { if (next !== null) onChange(next); }}
    renderOption={({ option, checked }) => {
      const meta = byValue.get(option.value);
      return <div className="pi-settings-select-row" data-option-value={option.value}>
        <div className="pi-settings-select-item">
          <span className={meta?.mono ? "pi-settings-select-label is-mono" : "pi-settings-select-label"}>{option.label}</span>
          {meta?.description ? <span className="pi-settings-select-desc">{meta.description}</span> : null}
        </div>
        {checked ? <IconCheck className="pi-settings-select-check" size={15} stroke={2} aria-hidden="true" /> : null}
      </div>;
    }}
  />;
}
