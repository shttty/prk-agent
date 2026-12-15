import { useTranslation } from "react-i18next";
import type { CapabilityCtx } from "../capability-types.ts";
import { Badge } from "@mantine/core";
import { Text } from "@mantine/core";
import InlineAlert from "../../../design-system/inline-alert/InlineAlert.tsx";
import { LibraryDetails } from "../LibraryDetails.tsx";
export function PeekEntry({ ctx }: { ctx: CapabilityCtx }) {
  const { t } = useTranslation();
  const { peekEntry, providers, shadower, kind, saving, setDeletion, mutateLibrary } = ctx;
return peekEntry ? <>
        <div className="capability-peek-head"><span className="capability-peek-name">{peekEntry.name}</span>
          <Badge component="span" variant={peekEntry.enabled && !peekEntry.locked && peekEntry.groupEnabled !== false ? "light" : "default"} color={peekEntry.enabled && !peekEntry.locked && peekEntry.groupEnabled !== false ? "accent" : "gray"} size="sm" tt="none" className="capability-peek-state" data-state={peekEntry.locked ? "locked" : peekEntry.groupEnabled === false ? "group-off" : peekEntry.enabled ? "on" : "off"}>{peekEntry.locked ? t("capabilities.peek.locked") : peekEntry.groupEnabled === false ? t("capabilities.peek.groupOff") : peekEntry.catalogued === false ? peekEntry.library?.status : peekEntry.enabled ? t("capabilities.peek.enabled") : t("capabilities.peek.disabled")}</Badge></div>
        <div className="capability-peek-sub">{providers.find((item) => item.id === peekEntry.group)?.name}</div>
        {peekEntry.description ? <Text size="sm" className="capability-description" data-field="description">{peekEntry.description}</Text> : null}
        {peekEntry.error ? <InlineAlert data-field="module-error">{peekEntry.error}</InlineAlert> : null}
        {peekEntry.source || peekEntry.defaultEnabled !== undefined || peekEntry.shadowedBy ? <dl className="capability-peek-facts">
          {peekEntry.shadowedBy ? <><dt>{t("capabilities.peek.shadowedBy")}</dt><dd data-field="shadowed-by" data-id={peekEntry.shadowedBy}>{shadower(peekEntry.shadowedBy)}</dd></> : null}
          {peekEntry.source ? <><dt>{t("capabilities.peek.source")}</dt><dd data-field="source">{peekEntry.source}</dd></> : null}
          {peekEntry.module ? <><dt>{t("capabilities.peek.module")}</dt><dd data-field="module">{peekEntry.module}</dd></> : null}
          {peekEntry.overridesBuiltin ? <><dt>{t("capabilities.peek.override")}</dt><dd data-field="overrides-builtin">{t("capabilities.peek.builtin")}</dd></> : null}
          {peekEntry.defaultEnabled !== undefined ? <><dt>{t("capabilities.peek.defaultState")}</dt><dd>{peekEntry.defaultEnabled ? t("capabilities.peek.on") : t("capabilities.peek.off")}</dd></> : null}
          {peekEntry.locked ? <><dt>{t("capabilities.peek.note")}</dt><dd>{t("capabilities.peek.required")}</dd></> : null}
        </dl> : null}
        {peekEntry.library ? <div id={`${kind}-library-detail`} className="capability-library-detail"><LibraryDetails entry={peekEntry.library} kind={kind} busy={saving} onAction={(action, saved) => action === "delete" ? setDeletion(saved) : void mutateLibrary(action, saved)} /></div> : null}
      </> : null;
}
