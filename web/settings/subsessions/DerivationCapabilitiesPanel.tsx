import { useTranslation } from "react-i18next";
import type { CapabilityCatalog, CapabilityChange, CapabilityEntry, CapabilityGroup } from "../capabilities/capability-types.ts";
import type { ToolModeName } from "../capabilities/panel/tool-mode.ts";
import { useState } from "react";
import { Tabs } from "@mantine/core";
import { Text } from "@mantine/core";
import { TextInput } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { modeChanges } from "../capabilities/panel/mode-changes.ts";
import { overlayRoleCapabilities } from "./overlay-role-capabilities.ts";
import { RolePackageLoadList } from "./RolePackageLoadList.tsx";
import { CapabilityGroupRows } from "./CapabilityGroupRows.tsx";
import "../capabilities/capabilities.css";

const matches = (needle: string, ...texts: (string | undefined)[]) => texts.some((text) => text?.toLowerCase().includes(needle));

type DerivationCapabilitiesPanelProps = { id: string; catalog: CapabilityCatalog | null; capabilities: Record<string, boolean>; disabled?: boolean; onChange: (capabilities: Record<string, boolean>) => void };

/** Tools, Skills and plugin loading for the defaults or one role: each value sits over the global settings. */
export function DerivationCapabilitiesPanel({ id, catalog, capabilities, disabled = false, onChange }: DerivationCapabilitiesPanelProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState("tools");
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState(() => new Set<string>());
  const { groups, entriesByGroup } = overlayRoleCapabilities(catalog, capabilities, tab);
  const needle = query.trim().toLowerCase();
  const sections = groups.map((group) => {
    const all = entriesByGroup.get(group.id) || [];
    const shown = !needle || matches(needle, group.name) ? all : all.filter((entry) => matches(needle, entry.name, entry.description));
    return { group, all, shown };
  }).filter(({ shown }) => shown.length > 0);

  const applyWrites = (writes: CapabilityChange[]) => {
    const next = { ...capabilities };
    for (const { id: key, enabled } of writes) {
      if (enabled === null || enabled === undefined) delete next[key];
      else next[key] = Boolean(enabled);
    }
    onChange(next);
  };
  const restoreIds = (ids: string[]) => applyWrites(ids.map((key) => ({ id: key, enabled: null })));
  const pickToolStop = (item: CapabilityEntry | CapabilityGroup, stop: "off" | "lazy" | "on") => {
    const nextMode: ToolModeName = stop === "on" ? (item.lazy ? "resident" : "on") : stop;
    const writes = modeChanges(item, nextMode);
    if (!writes.length) {
      writes.push({ id: item.id, enabled: nextMode !== "off" });
      if (nextMode !== "off" && item.lazy?.id) writes.push({ id: item.lazy.id, enabled: nextMode === "lazy" });
    }
    applyWrites(writes);
  };
  const toggleCollapse = (key: string) => setCollapsed((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  return <section id={id} className="subsession-capabilities" data-kind={tab}>
    <div className="subsession-capabilities-bar">
      <Tabs value={tab} onChange={(next) => { if (next) setTab(next); }} className="subsession-capabilities-tabs">
        <Tabs.List>
          <Tabs.Tab value="tools" id={`${id}-tab-tools`} data-role-cap-tab="tools">{t("subsessions.panel.tools")}</Tabs.Tab>
          <Tabs.Tab value="skills" id={`${id}-tab-skills`} data-role-cap-tab="skills">Skills</Tabs.Tab>
          <Tabs.Tab value="plugins" id={`${id}-tab-plugins`} data-role-cap-tab="plugins">{t("subsessions.panel.plugins")}</Tabs.Tab>
        </Tabs.List>
      </Tabs>
      <TextInput className="subsession-capabilities-search" size="xs" aria-label={t("subsessions.panel.filter")} placeholder={t("subsessions.panel.placeholder")} data-action="filter-capabilities"
        leftSection={<IconSearch size={14} />} value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
    </div>
    <div className="subsession-capabilities-body">
      {tab === "plugins" ? <RolePackageLoadList catalog={catalog} capabilities={capabilities} query={needle} disabled={disabled} onWrites={applyWrites} />
        : !sections.length ? <Text size="sm" c="dimmed" py="md">{needle ? t("subsessions.panel.noMatch") : t("subsessions.panel.empty")}</Text>
          : sections.map(({ group, all, shown }) => <CapabilityGroupRows key={group.id} group={group} all={all} shown={shown} tools={tab === "tools"}
            collapsed={!needle && collapsed.has(group.id)} disabled={disabled} onToggle={() => toggleCollapse(group.id)}
            onRestore={restoreIds} onWrites={applyWrites} onPickStop={pickToolStop} />)}
    </div>
  </section>;
}
