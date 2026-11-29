import { ActionIcon } from "@mantine/core";
import { IconArrowsMaximize, IconArrowsMinimize } from "@tabler/icons-react";

type ComposerExpandButtonProps = { expanded: boolean; onExpandedChange: (expanded: boolean) => void };

export function ComposerExpandButton({ expanded, onExpandedChange }: ComposerExpandButtonProps) {
  const Icon = expanded ? IconArrowsMinimize : IconArrowsMaximize;
  return (
    <ActionIcon id="composer-expand" type="button" variant="subtle" color="gray" size={22} radius="xl" flex="none"
      aria-label={expanded ? "收起大屏编辑" : "展开大屏编辑"} aria-expanded={expanded} aria-controls="composer"
      // Keep the editor focused, including the phone keyboard, while pressing the button.
      onMouseDown={(event) => event.preventDefault()} onClick={() => onExpandedChange(!expanded)}>
      <Icon size={16} stroke={1.7} aria-hidden="true" />
    </ActionIcon>
  );
}
