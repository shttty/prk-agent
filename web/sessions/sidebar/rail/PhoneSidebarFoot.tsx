import type { ReactNode } from "react";
import { Box, Flex } from "@mantine/core";

/** Phone drawer: the foot row, the link's dot on the left and the system buttons on the right. */
export function PhoneSidebarFoot({ connection, system }: { connection: ReactNode; system: ReactNode }) {
  return <Flex align="center" gap={6} h={50} pl={8} pr={8} flex="none" className="management-phone-foot">
    {connection}
    <Box flex={1} />
    {system}
  </Flex>;
}
