import { useTranslation } from "react-i18next";
import type { ComponentProps, ReactNode } from "react";
import type { CapabilityCtx, CapabilityEntry, CapabilityGroup, RowHandlers } from "../capability-types.ts";
import { ActionIcon } from "@mantine/core";
import { Tooltip } from "@mantine/core";
import { Badge } from "@mantine/core";
import { Text } from "@mantine/core";
import { IconSettings } from "@tabler/icons-react";
import { IconLock } from "@tabler/icons-react";
import { OverrideControl } from "./OverrideControl.tsx";
import { PackageLoadControl } from "./PackageLoadControl.tsx";
import { ModeControl } from "./ModeControl.tsx";
import { groupMode } from "./group-mode.ts";
import { groupItem } from "./group-item.ts";
import { firstSentence } from "./first-sentence.ts";
import { categoryOf } from "../provider-categories.ts";
import { statusLabels } from "../library-actions.ts";
import { PrkSwitch } from "../../../design-system/switch/PrkSwitch.tsx";
import { DetailHeader } from "../../list-page/DetailHeader.tsx";

/** Name + one grey line; badges ride on the name line. */
function Copy({ name, description, children, handlers }: { name: string; description: string; children: ReactNode; handlers: RowHandlers }) {
  return <div className="capability-copy" {...handlers}>
    <div className="capability-copy-head"><span className="capability-name" data-name={name}>{name}</span>{children}</div>
    {description ? <div className="capability-summary">{description}</div> : null}
  </div>;
}

const tag = (props: ComponentProps<typeof Badge<"span">> & Record<`data-${string}`, string>, text: string) => <Badge component="span" variant="light" color="gray" size="xs" tt="none" className="capability-stage" {...props}>{text}</Badge>;

/** One member line: name, summary, state badges and its own switch (disabled while the group is off). */
function ProviderRow({ ctx, entry }: { ctx: CapabilityCtx; entry: CapabilityEntry }) {
  const { t } = useTranslation();
  const { kind, peekOpen, peek, rowHandlers, disabled, change } = ctx;
  return <div className="capability-row capability-line" data-capability={entry.id} data-enabled={String(Boolean(entry.enabled))} data-group-enabled={String(entry.groupEnabled !== false)}
    data-available={String(entry.available !== false)} data-module={entry.module} data-pending={entry.pending ? "true" : undefined} data-overrides-builtin={entry.overridesBuiltin ? "true" : undefined}
    data-peeking={peekOpen && peek?.entry.id === entry.id ? "true" : undefined} id={entry.library ? `${kind}-entry-${encodeURIComponent(entry.library.name)}` : undefined} data-status={entry.library?.status}>
    <Copy name={entry.name} description={firstSentence(entry.description)} handlers={rowHandlers(entry)}>
      {entry.library ? tag({ "data-status": entry.library.status, "data-manual": String(entry.library.manual) }, Object.hasOwn(statusLabels, entry.library.status) ? t(statusLabels[entry.library.status as keyof typeof statusLabels]) : entry.library.status) : null}
      {entry.shadowedBy ? tag({ variant: "outline", className: "capability-stage capability-shadowed", "data-shadowed": "true" }, t("capabilities.provider.shadowed")) : null}
      {entry.overridesBuiltin ? tag({ "data-overrides-builtin": "true" }, t("capabilities.provider.overrides")) : null}
      {entry.error ? tag({ color: "red", "data-reason": "module-error" }, t("capabilities.provider.unavailable")) : null}
      {entry.pending ? tag({ "data-reason": "pending-inspection" }, t("capabilities.provider.pending")) : null}
      {entry.locked ? <Badge component="span" variant="transparent" color="gray" size="xs" tt="none" leftSection={<IconLock size={12} />} className="capability-lock" data-locked="true">{t("capabilities.provider.locked")}</Badge> : null}
    </Copy>
    {!entry.catalogued || entry.moduleOnly ? (entry.overridden ? <OverrideControl ctx={ctx} id={entry.id} overridden={entry.overridden} /> : null)
      : kind === "tools" ? <ModeControl ctx={ctx} item={entry} />
        : <span className="capability-pair"><OverrideControl ctx={ctx} id={entry.id} overridden={entry.overridden} /><PrkSwitch data-action="toggle-capability" aria-label={entry.name} checked={entry.locked === true || entry.configured === true} disabled={disabled(entry)} onChange={(event) => void change(entry.id, event.currentTarget.checked)} /></span>}
  </div>;
}

/**
 * The provider picked in the source list: its title line (count, 配置, the group switch — 混合 when members
 * disagree) and its member lines. `onBack` is set inside the phone sheet.
 */
export function ProviderDetail({ ctx, item, onBack }: { ctx: CapabilityCtx; item: CapabilityGroup | undefined; onBack?: () => void }) {
  const { t } = useTranslation();
  const { hits, drafts, counts, configurable, openConfig, kind, loading, saving, change, entries, savedGroup, savedEmpty, needle } = ctx;
  if (!item) return null;
  const { rows } = hits(item);
  const tools = kind === "tools";
  const grouped = groupItem(item);
  const mode = tools ? groupMode(grouped.item, entries.filter((entry) => entry.group === item.id)) : undefined;
  const count = counts.get(item.id) ?? 0;
  const empty = item.id === savedGroup && !needle;
  return <div className="settings-detail capability-detail" data-scroll="detail">
    <section className="capability-section" data-provider-section={item.id}>
      <DetailHeader title={item.name} onBack={onBack} backAction="close-provider" data-capability-group={item.id} data-state={!item.enabled ? "off" : mode === null ? "mixed" : "on"}
        meta={<><span className="capability-count" data-count={count}>{t("capabilities.provider.items", { count })}</span>{item.id === "group:tools:local" && item.available === false ? <span data-reason="local-only">{t("capabilities.provider.localOnly")}</span> : null}</>}>
        <PackageLoadControl ctx={ctx} group={item} />
        {configurable && categoryOf(item.id) !== "remote" ? <Tooltip label={t("capabilities.provider.configure")}><ActionIcon className="capability-config-open" data-action="open-config" data-provider={item.id} variant="subtle" color="gray" aria-label={t("capabilities.provider.configureLabel")} onClick={() => openConfig(item)}>
          <IconSettings size={16} />{drafts[item.id] !== undefined ? <span className="capability-dirty" data-dirty="true" /> : null}
        </ActionIcon></Tooltip> : null}
        {tools ? <ModeControl ctx={ctx} item={grouped.item} group mode={mode} writes={grouped.writes} />
          : <span className="capability-pair"><OverrideControl ctx={ctx} id={item.id} overridden={item.overridden} /><PrkSwitch data-action="toggle-group" aria-label={item.name} checked={item.enabled === true} disabled={saving || item.available === false} onChange={(event) => void change(item.id, event.currentTarget.checked)} /></span>}
      </DetailHeader>
      <div className="capability-list capability-rows" id={`${kind}-library-list`} data-group-enabled={String(item.enabled !== false)} aria-busy={loading || saving}>
        {rows.map((entry) => <ProviderRow key={entry.id} ctx={ctx} entry={entry} />)}
        {!rows.length ? <Text size="sm" c="dimmed" data-empty={empty ? "saved" : "match"}>{empty ? savedEmpty : t("capabilities.provider.noMatch")}</Text> : null}
      </div>
    </section>
  </div>;
}
