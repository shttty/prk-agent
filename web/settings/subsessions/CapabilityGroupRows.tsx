import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import type { CapabilityChange, CapabilityEntry, CapabilityGroup } from "../capabilities/capability-types.ts";
import type { ToolModeName } from "../capabilities/panel/tool-mode.ts";
import { ActionIcon } from "@mantine/core";
import { IconChevronDown } from "@tabler/icons-react";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import { PrkTriSwitch } from "../../design-system/switch/PrkTriSwitch.tsx";
import { firstSentence } from "../capabilities/panel/first-sentence.ts";
import { toolMode } from "../capabilities/panel/tool-mode.ts";
import { RoleRestoreButton } from "./RoleRestoreButton.tsx";

type Stop = "off" | "lazy" | "on";
const stopOf = (mode: ToolModeName) => (mode === "resident" ? "on" : mode);
const owned = (item: CapabilityEntry | CapabilityGroup) => [item.overridden ? item.id : null, item.lazy?.overridden ? item.lazy.id : null].filter((id) => id !== null);

function lazyReason(t: TFunction, item: CapabilityEntry | CapabilityGroup, isGroup: boolean) {
  if (!item.lazy) return t("subsessions.group.unsupported");
  if ("exposure" in item && item.exposure === "model-only") return t("subsessions.group.internal");
  if (item.lazy.available === true || item.enabled === false) return "";
  return isGroup ? t("subsessions.group.emptyGroup") : t("subsessions.group.unavailable");
}

type CapabilityGroupRowsProps = {
  group: CapabilityGroup; all: CapabilityEntry[]; shown: CapabilityEntry[]; tools: boolean; collapsed: boolean; disabled: boolean;
  onToggle: () => void; onRestore: (ids: string[]) => void; onWrites: (writes: CapabilityChange[]) => void; onPickStop: (item: CapabilityEntry | CapabilityGroup, stop: Stop) => void;
};

/** One provider group of the overrides panel: its own switch, then member rows (only `shown` while filtering). */
export function CapabilityGroupRows({ group, all, shown, tools, collapsed, disabled, onToggle, onRestore, onWrites, onPickStop }: CapabilityGroupRowsProps) {
  const { t } = useTranslation();
  const modes = tools ? new Set(all.map(toolMode)) : null;
  const mode: ToolModeName | null | undefined = !tools ? undefined : !group.enabled ? "off" : modes && modes.size > 1 ? null : modes?.size === 1 ? [...modes][0] ?? toolMode(group) : toolMode(group);
  return <section className="capability-section" data-provider-section={group.id}>
    <header className="capability-group capability-line" data-capability-group={group.id} data-state={!group.enabled ? "off" : mode === null ? "mixed" : "on"}>
      <div className="capability-copy">
        <div className="capability-copy-head">
          <h4 className="capability-group-name" title={group.name}>{group.name}</h4>
          <span className="capability-count" data-count={all.length}>{t("subsessions.group.items", { count: all.length })}</span>
          <ActionIcon className="capability-members-toggle" data-action="toggle-members" data-collapsed={String(collapsed)} size="sm" variant="subtle" color="gray" aria-expanded={!collapsed} aria-label={collapsed ? t("subsessions.group.expand") : t("subsessions.group.collapse")} onClick={onToggle}>
            <IconChevronDown size={15} stroke={1.8} />
          </ActionIcon>
        </div>
      </div>
      {tools ? group.id === "group:tools:local" ? null : (
        <span className="capability-mode" data-mode={mode ?? "mixed"} data-lazy-available={String(group.lazy?.available === true)}>
          <PrkTriSwitch label={t("subsessions.group.groupLabel", { name: group.name })} value={mode === null ? null : stopOf(mode ?? "off")} lazyReason={lazyReason(t, group, true) || undefined}
            disabled={disabled || group.available === false}
            leading={<RoleRestoreButton ids={owned(group)} capabilityId={group.id} lazyOverridden={group.lazy?.overridden} disabled={disabled} onRestore={onRestore} />}
            onChange={(stop) => onPickStop(group, stop)} />
        </span>
      ) : (
        <span className="capability-pair">
          <RoleRestoreButton ids={group.overridden ? [group.id] : []} capabilityId={group.id} disabled={disabled} onRestore={onRestore} />
          <PrkSwitch data-action="toggle-group" aria-label={group.name} checked={group.enabled === true} disabled={disabled || group.available === false}
            onChange={(event) => onWrites([{ id: group.id, enabled: event.currentTarget.checked }])} />
        </span>
      )}
    </header>
    {collapsed ? null : <div className="capability-rows" data-group-enabled={String(group.enabled !== false)}>
      {shown.map((entry) => {
        const entryMode = tools ? toolMode(entry) : undefined;
        const rowDisabled = disabled || entry.locked === true || entry.available === false || entry.groupEnabled === false;
        return <div key={entry.id} className="capability-row capability-line" data-capability={entry.id} data-enabled={String(Boolean(entry.enabled))} data-group-enabled={String(entry.groupEnabled !== false)}>
          <div className="capability-copy">
            <div className="capability-copy-head"><span className="capability-name" data-name={entry.name}>{entry.name}</span></div>
            {entry.description ? <div className="capability-summary">{firstSentence(entry.description)}</div> : null}
          </div>
          {tools ? (
            <span className="capability-mode" data-mode={entryMode ?? "off"} data-lazy-available={String(entry.lazy?.available === true)}>
              <PrkTriSwitch label={t("subsessions.group.entryLabel", { name: entry.name })} value={stopOf(entryMode ?? "off")} lazyReason={lazyReason(t, entry, false) || undefined} disabled={rowDisabled}
                leading={<RoleRestoreButton ids={owned(entry)} capabilityId={entry.id} lazyOverridden={entry.lazy?.overridden} disabled={disabled} onRestore={onRestore} />}
                onChange={(stop) => onPickStop(entry, stop)} />
            </span>
          ) : (
            <span className="capability-pair">
              <RoleRestoreButton ids={entry.overridden ? [entry.id] : []} capabilityId={entry.id} disabled={disabled} onRestore={onRestore} />
              <PrkSwitch size="sm" data-action="toggle-capability" aria-label={entry.name} checked={entry.locked === true || entry.configured === true} disabled={rowDisabled}
                onChange={(event) => onWrites([{ id: entry.id, enabled: event.currentTarget.checked }])} />
            </span>
          )}
        </div>;
      })}
    </div>}
  </section>;
}
