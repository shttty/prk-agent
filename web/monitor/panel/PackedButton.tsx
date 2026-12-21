import { Flex, UnstyledButton } from "@mantine/core";
import type { Icon } from "@tabler/icons-react";
import StatusDot, { type StatusTone } from "../../design-system/status-dot/StatusDot.tsx";

type PackedButtonProps = { part: string; icon: Icon; name: string; count: number; tone?: StatusTone };

/** Native submit keeps the thread portal's shortcuts attached to the panel's form. */
export function PackedButton({ part, icon: Glyph, name, count, tone }: PackedButtonProps) {
  if (!count) return null;
  return <UnstyledButton type="submit" value={part} h="100%" flex={1} title={`${name} ${count}`} aria-label={`${name} ${count}`}>
    <Flex align="center" justify="center" gap={8}>
      <Glyph size={18} stroke={1.6} />
      {tone && <StatusDot tone={tone} size={6} />}
      {count}
    </Flex>
  </UnstyledButton>;
}
