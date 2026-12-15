import { useTranslation } from "react-i18next";
import { Box, Flex, SegmentedControl, Tooltip, VisuallyHidden } from "@mantine/core";
import { IconFolder, IconServer2 } from "@tabler/icons-react";
import type { StatusTone } from "../../../design-system/status-dot/StatusDot.tsx";
import type { ViewMode } from "../../../workbench/store/store-types.ts";

type ViewSwitchProps = { value: ViewMode; onChange: (value: ViewMode) => void; vertical: boolean; pip: StatusTone | null };

const VIEWS = [{ value: "projects", label: "sidebar.viewSwitch.projects", icon: IconFolder }, { value: "instances", label: "sidebar.viewSwitch.instances", icon: IconServer2 }] as const;

/** Group the list by project or by instance: two icon tabs, the current one marked. `pip` (the folded desktop sidebar)
 * puts the most urgent attention tone on the current tab. */
export function ViewSwitch({ value, onChange, vertical, pip }: ViewSwitchProps) {
  const { t } = useTranslation();
  return <SegmentedControl
    id="management-view-switch"
    className="management-view-switch"
    orientation={vertical ? "vertical" : "horizontal"}
    size="xs"
    value={value}
    onChange={onChange}
    data={VIEWS.map(({ value: view, label, icon: ViewIcon }) => ({ value: view, label: <Tooltip label={t(label)} position={vertical ? "right" : "bottom"}>
      <Flex pos="relative" align="center" justify="center" className="management-view-tab">
        <ViewIcon size={vertical ? 18 : 17} stroke={1.75} aria-hidden="true" />
        {/* Notification dot: placed over the icon's corner. */}
        {pip && view === value && <Box component="span" className="management-rail-pip" data-attention-pip={pip} />}
        <VisuallyHidden>{t(label)}</VisuallyHidden>
      </Flex>
    </Tooltip> }))}
  />;
}
