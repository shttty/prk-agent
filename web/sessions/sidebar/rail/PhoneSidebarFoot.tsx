import type { ReactNode } from "react";
import { Flex } from "@mantine/core";

/** Expanded sidebar: the foot row, the link's dot on the left and the system buttons on the right. */
export function PhoneSidebarFoot({ connection, system }: { connection: ReactNode; system: ReactNode }) {
  return <Flex align="center" gap={2} h={62} pl={8} pr={8} flex="none" className="management-phone-foot">
    {connection}
    {system}
  </Flex>;
}
