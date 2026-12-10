import { useRef } from "react";
import { ActionIcon, Kbd, TextInput } from "@mantine/core";
import { IconSearch, IconX } from "@tabler/icons-react";
import { useSearchShortcut } from "./use-search-shortcut.ts";

type SidebarSearchProps = { value: string; onChange: (value: string) => void; shortcut: boolean };

/** Filters the list by session title, project or instance as you type; clearing it (or Escape) brings the groups back. */
export function SidebarSearch({ value, onChange, shortcut }: SidebarSearchProps) {
  const input = useRef<HTMLInputElement>(null);
  useSearchShortcut(input, shortcut);
  const clear = value
    ? <ActionIcon data-action="clear-session-search" variant="subtle" color="gray" size={22} aria-label="清空搜索" onClick={() => { onChange(""); input.current?.focus(); }}><IconX size={14} /></ActionIcon>
    : shortcut ? <Kbd size="xs" title="按 / 搜索">/</Kbd> : null;
  return <TextInput
    ref={input}
    id="session-search"
    className="management-search"
    flex="none"
    mx={8}
    mt={8}
    mb={4}
    type="search"
    value={value}
    onChange={(event) => onChange(event.currentTarget.value)}
    onKeyDown={(event) => {
      if (event.key !== "Escape" || !value) return;
      event.stopPropagation();
      onChange("");
    }}
    placeholder="搜索会话、项目或实例"
    aria-label="搜索会话"
    leftSection={<IconSearch size={15} stroke={1.75} />}
    rightSection={clear}
    rightSectionPointerEvents={value ? "all" : "none"}
  />;
}
