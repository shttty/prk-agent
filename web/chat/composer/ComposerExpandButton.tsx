import { useTranslation } from "react-i18next";
import { ActionIcon } from "@mantine/core";
import { IconArrowsDiagonal, IconArrowsDiagonalMinimize } from "@tabler/icons-react";

type ComposerExpandButtonProps = { expanded: boolean; onExpandedChange: (expanded: boolean) => void };

export function ComposerExpandButton({ expanded, onExpandedChange }: ComposerExpandButtonProps) {
  const { t } = useTranslation();
  const Icon = expanded ? IconArrowsDiagonalMinimize : IconArrowsDiagonal;
  return (
    <ActionIcon id="composer-expand" type="button" variant="subtle" color="gray" size={22} radius="xl" flex="none"
      aria-label={expanded ? t("composer.editor.collapse") : t("composer.editor.expand")} aria-expanded={expanded} aria-controls="composer"
      // Keep the editor focused, including the phone keyboard, while pressing the button.
      onMouseDown={(event) => event.preventDefault()} onClick={() => onExpandedChange(!expanded)}>
      <Icon size={17} stroke={1.7} aria-hidden="true" />
    </ActionIcon>
  );
}
