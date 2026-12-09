import { Box, Flex, SegmentedControl, Tooltip, VisuallyHidden } from "@mantine/core";
import { IconFolder, IconServer2, type Icon } from "@tabler/icons-react";
import type { StatusTone } from "../../../design-system/status-dot/StatusDot.tsx";
import type { ViewMode } from "../../../workbench/store/store-types.ts";

type ViewSwitchProps = { value: ViewMode; onChange: (value: ViewMode) => void; vertical: boolean; pip: StatusTone | null };

const VIEWS: { value: ViewMode; label: string; icon: Icon }[] = [{ value: "projects", label: "按项目分组", icon: IconFolder }, { value: "instances", label: "按实例分组", icon: IconServer2 }];

/** Group the list by project or by instance: two icon tabs, the current one marked. `pip` (the folded desktop sidebar)
 * puts the most urgent attention tone on the current tab. */
export function ViewSwitch({ value, onChange, vertical, pip }: ViewSwitchProps) {
  return <SegmentedControl
    id="management-view-switch"
    className="management-view-switch"
    orientation={vertical ? "vertical" : "horizontal"}
    size="xs"
    value={value}
    onChange={onChange}
    data={VIEWS.map(({ value: view, label, icon: ViewIcon }) => ({ value: view, label: <Tooltip label={label} position={vertical ? "right" : "bottom"}>
      <Flex pos="relative" align="center" justify="center" className="management-view-tab">
        <ViewIcon size={vertical ? 18 : 17} stroke={1.75} aria-hidden="true" />
        {/* Notification dot: placed over the icon's corner. */}
        {pip && view === value && <Box component="span" className="management-rail-pip" data-attention-pip={pip} />}
        <VisuallyHidden>{label}</VisuallyHidden>
      </Flex>
    </Tooltip> }))}
  />;
}
