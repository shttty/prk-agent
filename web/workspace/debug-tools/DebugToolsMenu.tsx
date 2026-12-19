import { useTranslation } from "react-i18next";
import { ActionIcon, Tooltip } from "@mantine/core";
import { Menu } from "../../design-system/overlay/Menu.tsx";
import { IconBug } from "@tabler/icons-react";
import { useState } from "react";
import type { Engine } from "../editor-dock/engine/engine-types.ts";
import { DEBUG_TOOLS } from "./debug-tool-table.ts";
import { useDebugModePreference } from "./use-debug-mode-preference.ts";

type DebugToolsMenuProps = { engine: Engine | null; onOpened?: () => void };

/** The workspace bar's debug tools dropdown; it renders only while debug mode is on. `onOpened`: a tool was picked and shown. */
export function DebugToolsMenu({ engine, onOpened }: DebugToolsMenuProps) {
  const { t } = useTranslation();
  const [enabled] = useDebugModePreference();
  const [opened, setOpened] = useState(false);
  if (!enabled) return null;
  return <Menu id="debug-tools-menu" position="bottom-end" shadow="md" width={160} opened={opened} onChange={setOpened}>
    <Tooltip label={t("debugTools.menu.tooltip")} disabled={opened}><Menu.Target><ActionIcon data-action="debug-tools" size={26} variant="subtle" color="gray" aria-label={t("debugTools.menu.label")}><IconBug size={17} /></ActionIcon></Menu.Target></Tooltip>
    <Menu.Dropdown>
      <Menu.Label>{t("debugTools.menu.title")}</Menu.Label>
      {DEBUG_TOOLS.map((tool) => <Menu.Item key={tool.id} data-action="open-debug-tool" data-tool={tool.id} disabled={!engine} onClick={() => { if (engine) { tool.open(engine); onOpened?.(); } }}>{t(tool.label)}</Menu.Item>)}
    </Menu.Dropdown>
  </Menu>;
}
