import { Flex, Text } from "@mantine/core";
import { IconWifiOff } from "@tabler/icons-react";

/** A thin strip over the list while the link is broken; nothing at all otherwise. */
export function ConnectionStrip({ text }: { text: string }) {
  if (!text) return null;
  return <Flex align="center" gap={6} h={28} mx={8} mt={8} px={10} flex="none" className="management-connection-strip" data-connection-strip="" role="status">
    <IconWifiOff size={14} stroke={1.75} aria-hidden="true" />
    <Text component="span" inherit truncate="end">{text}</Text>
  </Flex>;
}
