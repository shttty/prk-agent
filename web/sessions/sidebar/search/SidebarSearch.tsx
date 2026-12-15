import { useTranslation } from "react-i18next";
import { ActionIcon, Kbd, TextInput } from "@mantine/core";
import { IconSearch, IconX } from "@tabler/icons-react";

type SidebarSearchProps = {
  value: string;
  onChange: (value: string) => void;
  shortcut: boolean;
  expanded: boolean;
  onFocusChange: (focused: boolean) => void;
};

/** Filters the list by session title, project or instance as you type; clearing it (or Escape) brings the groups back. */
export function SidebarSearch({ value, onChange, shortcut, expanded, onFocusChange }: SidebarSearchProps) {
  const { t } = useTranslation();
  const clear = value
    ? <ActionIcon data-action="clear-session-search" variant="subtle" color="gray" size={22} aria-label={t("sidebar.sidebarSearch.clear")} onMouseDown={(event) => event.preventDefault()} onClick={() => onChange("")}><IconX size={14} /></ActionIcon>
    : shortcut ? <Kbd size="xs" title={t("sidebar.sidebarSearch.shortcut")}>/</Kbd> : null;
  return <TextInput
    id="session-search"
    className="management-search"
    flex={1}
    miw={0}
    type="search"
    value={value}
    onFocus={() => onFocusChange(true)}
    onBlur={() => onFocusChange(false)}
    onChange={(event) => onChange(event.currentTarget.value)}
    onKeyDown={(event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      if (value) onChange("");
      else event.currentTarget.blur();
    }}
    placeholder={expanded ? t("sidebar.sidebarSearch.expanded") : t("sidebar.sidebarSearch.short")}
    aria-label={t("sidebar.sidebarSearch.label")}
    leftSection={<IconSearch size={14} stroke={1.75} />}
    rightSection={clear}
    rightSectionPointerEvents={value ? "all" : "none"}
  />;
}
