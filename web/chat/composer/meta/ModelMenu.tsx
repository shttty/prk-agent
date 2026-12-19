import { useBackToClose } from "../../../design-system/overlay/use-back-to-close.ts";
import { useTranslation } from "react-i18next";
import { Menu } from "../../../design-system/overlay/Menu.tsx";
import { UnstyledButton } from "@mantine/core";
import { IconChevronDown } from "@tabler/icons-react";
import { IconChevronLeft } from "@tabler/icons-react";
import { IconChevronRight } from "@tabler/icons-react";
import { IconSelector } from "@tabler/icons-react";
import { useState } from "react";
import type { ChatActions } from "../../thread/chat-actions-types.ts";
import type { ComposerTier } from "./composer-tier.ts";
import type { SettingKind } from "./SettingChoices.tsx";
import { ModelList } from "./ModelList.tsx";
import { ModelCatalogRefreshItem } from "./ModelCatalogRefreshItem.tsx";
import { SettingChoices, SPEED_LABELS } from "./SettingChoices.tsx";
import { useComposerSettings } from "./use-composer-settings.ts";
const TITLES = { thinking: "composer.model.thinking", toolMode: "composer.model.toolMode", speed: "composer.model.speed" } as const;
const OPEN: Record<SettingKind, string> = { thinking: "open-thinking-levels", toolMode: "open-tool-modes", speed: "open-speed" };
/**
 * The model pill and its menu: models by provider, a catalog refresh outside the scrolling list, then entries for the settings that have no pill of their own
 * (`folded`). On the phone those entries switch the same dropdown to their values (with a way back); on the desktop
 * they open a side submenu.
 */
type ModelMenuProps = { actions: ChatActions; tier: ComposerTier; folded: SettingKind[] };

export function ModelMenu({ actions, tier, folded }: ModelMenuProps) {
  const { t } = useTranslation();
  const settings = useComposerSettings();
  const { modelCatalog, modelValue, selectedModel } = settings;
  const [selectedPanel, setPanel] = useState<SettingKind | null>(null);
  const panel = selectedPanel === "speed" && !selectedModel?.supportsSpeed ? null : selectedPanel;
  const entries: SettingKind[] = selectedModel?.supportsSpeed ? ["speed", ...folded] : folded;
  const phone = tier === "phone";
  useBackToClose(phone && Boolean(panel), () => setPanel(null), true);
  const current: Record<SettingKind, string | undefined> = { thinking: settings.thinkingLevel, toolMode: settings.toolMode, speed: t(SPEED_LABELS[settings.speed]) };
  const disabled = settings.modelDisabled && entries.every((kind) => settings[`${kind}Disabled`]);
  const label = selectedModel ? selectedModel.label : modelValue || (modelCatalog.error ? t("composer.model.unavailable") : modelCatalog.value ? t("composer.model.empty") : t("composer.model.loading"));
  const entryLabel = (kind: SettingKind) => <span className="pi-setting-entry"><span>{t(TITLES[kind])}</span><span className="pi-setting-entry-value">{current[kind] || t("composer.model.unknown")}</span></span>;
  const entry = (kind: SettingKind) => phone
    ? <Menu.Item key={kind} data-action={OPEN[kind]} closeMenuOnClick={false} rightSection={<IconChevronRight size={14} stroke={1.8} />} onClick={() => setPanel(kind)}>{entryLabel(kind)}</Menu.Item>
    : <Menu.Sub key={kind} position="right-end" offset={4}>
      <Menu.Sub.Target><Menu.Sub.Item data-action={OPEN[kind]}>{entryLabel(kind)}</Menu.Sub.Item></Menu.Sub.Target>
      <Menu.Sub.Dropdown className="pi-model-menu"><SettingChoices kind={kind} actions={actions} /></Menu.Sub.Dropdown>
    </Menu.Sub>;
  return (
    // Menu.Target overwrites its child's id with the menu id, so the stable id lives on Menu.
    <Menu id="chat-model-select" position="top-start" offset={8} withinPortal shadow="md" width={phone ? 280 : 300} onClose={() => setPanel(null)}>
      <Menu.Target>
        <UnstyledButton type="button" className="pi-setting-pill pi-model-pill" data-setting-value={modelValue} title={modelValue || t("composer.model.unknownTitle")} aria-label={t("composer.model.current", { label })} disabled={disabled}>
          <span className="pi-setting-pill-text">{label}</span>
          {phone ? <IconSelector size={13} stroke={1.8} /> : <IconChevronDown size={12} stroke={1.8} />}
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown className="pi-model-menu" data-panel={panel || "models"}>
        {panel ? <>
          <Menu.Item className="pi-setting-back" data-action="close-setting-panel" closeMenuOnClick={false} leftSection={<IconChevronLeft size={14} stroke={1.8} />} onClick={() => setPanel(null)}>{t(TITLES[panel])}</Menu.Item>
          <Menu.Divider />
          <SettingChoices kind={panel} actions={actions} />
        </> : <>
          <ModelList actions={actions} />
          <Menu.Divider />
          <ModelCatalogRefreshItem actions={actions} />
          {entries.length ? <Menu.Divider /> : null}
          {entries.map(entry)}
        </>}
      </Menu.Dropdown>
    </Menu>
  );
}
