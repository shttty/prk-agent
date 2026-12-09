import { Flex, Tooltip } from "@mantine/core";
import StatusDot from "../../../design-system/status-dot/StatusDot.tsx";
import type { SidebarConnection } from "./use-sidebar-connection.ts";

/** The link's state as one small dot at the sidebar's foot (its words in the tooltip). */
export function ConnectionDot({ connection, tooltip }: { connection: SidebarConnection; tooltip: "right" | "top" }) {
  return <Tooltip label={connection.label} position={tooltip}>
    <Flex id="management-connection-status" data-status={connection.status} role="status" aria-label={connection.label} w={32} h={24} align="center" justify="center" flex="none">
      <StatusDot className="management-connection-dot" tone={connection.tone} size={7} />
    </Flex>
  </Tooltip>;
}
