import { Flex, UnstyledButton } from "@mantine/core";
import type { Icon } from "@tabler/icons-react";
import StatusDot, { type StatusTone } from "../../design-system/status-dot/StatusDot.tsx";

type PackedButtonProps = { part: string; icon: Icon; name: string; count: number; value?: string; tone?: StatusTone };

/** Native submit keeps the thread portal's shortcuts attached to the panel's form. `value` replaces the shown count. */
export function PackedButton({ part, icon: Glyph, name, count, value = String(count), tone }: PackedButtonProps) {
  if (!count) return null;
  return <UnstyledButton type="submit" value={part} h="100%" flex={1} title={`${name} ${value}`} aria-label={`${name} ${value}`}>
    <Flex align="center" justify="center" gap={8}>
      <Glyph size={18} stroke={1.6} />
      {tone && <StatusDot tone={tone} size={6} />}
      {value}
    </Flex>
  </UnstyledButton>;
}
