import { useMemo, useState, type FocusEvent, type MouseEvent } from "react";
import { Select, type ComboboxItem, type OptionsFilter } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { filterSelectOptions } from "./filter-select-options.ts";
import type { SettingsSelectOption, SettingsSelectProps } from "./select-types.ts";
import { useSettingsEscapeHold } from "./use-settings-escape-hold.ts";
import "./settings-select.css";

const EMPTY_SENTINEL = "__prk_empty__";
const encode = (value: string) => (value === "" ? EMPTY_SENTINEL : value);
const decode = (value: string) => (value === EMPTY_SENTINEL ? "" : value);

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

  const { data, metaByEncoded, selectedLabel, hasDescriptions } = useMemo(() => {
    const map = new Map<string, SettingsSelectOption>();
    const items: ComboboxItem[] = [];
    for (const option of options) {
      const encoded = encode(option.value);
      if (map.has(encoded)) continue;
      map.set(encoded, option);
      items.push({ value: encoded, label: option.label, ...(option.disabled ? { disabled: true } : {}) });
    }
    const currentEncoded = encode(value);
    if (value && !map.has(currentEncoded)) {
      const fallback: SettingsSelectOption = { value, label: value };
      map.set(currentEncoded, fallback);
      items.push({ value: currentEncoded, label: value });
    }
    const hasDescriptions = [...map.values()].some((item) => Boolean(item.description));
    return { data: items, metaByEncoded: map, selectedLabel: map.get(currentEncoded)?.label ?? "", hasDescriptions };
  }, [options, value]);

  const filter: OptionsFilter | undefined = searchable
    ? ({ options: items, search }) => filterSelectOptions(items, search, metaByEncoded)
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

  const encodedValue = metaByEncoded.has(encode(value)) ? encode(value) : null;

  return <Select
    {...rest}
    data={data}
    value={encodedValue}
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
    onChange={(next) => { if (next !== null) onChange(decode(next)); }}
    renderOption={({ option, checked }) => {
      const meta = metaByEncoded.get(option.value);
      const rawValue = meta ? meta.value : decode(option.value);
      return <div className="pi-settings-select-row" data-option-value={rawValue}>
        <div className="pi-settings-select-item">
          <span className={meta?.mono ? "pi-settings-select-label is-mono" : "pi-settings-select-label"}>{option.label}</span>
          {meta?.description ? <span className="pi-settings-select-desc">{meta.description}</span> : null}
        </div>
        {checked ? <IconCheck className="pi-settings-select-check" size={15} stroke={2} aria-hidden="true" /> : null}
      </div>;
    }}
  />;
}
