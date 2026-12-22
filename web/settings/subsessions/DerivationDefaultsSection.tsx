import { useTranslation } from "react-i18next";
import type { DerivationDefaults, DerivationDraft, ToolModeChoice } from "./subsession-types.ts";
import type { CapabilityCatalog } from "../capabilities/capability-types.ts";
import type { ReactNode } from "react";
import { Button } from "@mantine/core";
import { Group } from "@mantine/core";
import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { Textarea } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import { delegationSelectOptions } from "../select/delegation-select-options.ts";
import { policiesForScope } from "../../sessions/delegation/delegation-constants.ts";
import { DelegationHint } from "../../sessions/delegation/DelegationHint.tsx";
import { CapabilityOverrides } from "./CapabilityOverrides.tsx";

const toolModeChoice = (value: string): ToolModeChoice => (value === "code" || value === "direct" ? value : "");
const DEPTH_OPTIONS = Array.from({ length: 10 }, (_, index) => ({ value: String(index + 1), label: `${index + 1}` }));

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return <div className="subsession-field">
    <div className="subsession-field-label"><span>{label}</span>{hint}</div>
    <div className="subsession-field-control">{children}</div>
  </div>;
}

type DerivationDefaultsSectionProps = {
  draft: DerivationDraft; defaults: DerivationDefaults; catalog: CapabilityCatalog | null; busy: boolean; saving: boolean; saved: boolean; error: string;
  onChange: (patch: Partial<DerivationDraft>) => void; onSave: () => void;
};

export function DerivationDefaultsSection({ draft, defaults, catalog, busy, saving, saved, error, onChange, onSave }: DerivationDefaultsSectionProps) {
  const { t } = useTranslation();
  const policies = policiesForScope(draft.delegationPolicies, "session");
  const TOOL_MODE_OPTIONS = [{ value: "", label: t("subsessions.defaults.inherit") }, { value: "code", label: "code" }, { value: "direct", label: "direct" }];
  return <section className="settings-section subsession-section" data-section="derivation-defaults">
    <div className="subsession-section-head">
      <h3 className="pi-settings-heading">{t("subsessions.defaults.title")}</h3>
      <Group gap={10} wrap="nowrap">
        {saved ? <span id="derivation-defaults-status" className="subsession-status" data-status="saved" role="status">{t("subsessions.defaults.saved")}</span> : null}
        <Button id="save-derivation-defaults" size="xs" loading={saving} disabled={busy} onClick={onSave}>{t("subsessions.defaults.save")}</Button>
      </Group>
    </div>
    {error ? <InlineAlert id="derivation-defaults-error" data-status="error">{error}</InlineAlert> : null}
    <div className="subsession-card">
      <Field label={t("subsessions.defaults.delegation")} hint={<DelegationHint id="derivation-delegation-hint" level={draft.delegation} policies={policies} />}>
        <SettingsSelect id="derivation-default-delegation" className="subsession-select" size="xs" aria-label={t("subsessions.defaults.delegationLabel")} value={draft.delegation} disabled={busy}
          options={delegationSelectOptions({ policies, current: draft.delegation })} onChange={(delegation) => onChange({ delegation })} />
      </Field>
      <Field label={t("subsessions.defaults.tool")}>
        <SettingsSelect id="derivation-default-tool-mode" className="subsession-select" size="xs" aria-label={t("subsessions.defaults.toolLabel")} value={draft.defaultToolMode} disabled={busy}
          options={TOOL_MODE_OPTIONS} onChange={(next) => onChange({ defaultToolMode: toolModeChoice(next) })} />
      </Field>
      <Field label={t("subsessions.defaults.isolated")}>
        <PrkSwitch id="derivation-default-isolated" aria-label={t("subsessions.defaults.isolatedLabel")} checked={draft.defaultIsolated} disabled={busy}
          onChange={(event) => onChange({ defaultIsolated: event.currentTarget.checked })} />
      </Field>
      <Field label={t("subsessions.defaults.depth")}>
        <SettingsSelect id="derivation-max-depth" className="subsession-select" size="xs" aria-label={t("subsessions.defaults.depthLabel")} value={String(draft.maxDepth)} disabled={busy}
          options={DEPTH_OPTIONS} onChange={(next) => onChange({ maxDepth: Number(next) })} />
      </Field>
      <CapabilityOverrides id="derivation-default-capabilities" scope={t("subsessions.defaults.scope")} fallback={t("subsessions.defaults.fallback")} catalog={catalog}
        capabilities={draft.defaultCapabilities} disabled={busy} onChange={(defaultCapabilities) => onChange({ defaultCapabilities })} />
      <div className="subsession-field is-column">
        <div className="subsession-field-head">
          <span className="subsession-field-label">{t("subsessions.defaults.instructions")}</span>
          {draft.defaultInstructions !== defaults.defaultInstructions ? <Button id="reset-derivation-instructions" size="compact-xs" variant="subtle" color="gray" disabled={busy}
            onClick={() => onChange({ defaultInstructions: defaults.defaultInstructions })}>{t("subsessions.defaults.restore")}</Button> : null}
        </div>
        <Textarea id="derivation-default-instructions" size="xs" aria-label={t("subsessions.defaults.instructionsLabel")} autosize minRows={2} maxRows={4} value={draft.defaultInstructions} disabled={busy}
          onChange={(event) => onChange({ defaultInstructions: event.currentTarget.value })} />
      </div>
    </div>
  </section>;
}
