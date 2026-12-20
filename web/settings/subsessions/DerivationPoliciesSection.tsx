import { useTranslation } from "react-i18next";
import { Button } from "@mantine/core";
import { Group } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { delegationDescription, delegationOptions } from "../../sessions/delegation/delegation-constants.ts";
import { delegationPolicyOverrides } from "./delegation-policy-overrides.ts";
import type { DerivationDraft } from "./subsession-types.ts";

type DerivationPoliciesSectionProps = {
  policies: DerivationDraft["delegationPolicies"];
  builtinPolicies: DerivationDraft["delegationPolicies"];
  busy: boolean;
  changed: boolean;
  onSave: () => void;
  error: string;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onReset: (id: string) => void;
};

export function DerivationPoliciesSection({ policies, builtinPolicies, busy, changed, onSave, error, onAdd, onEdit, onDelete, onReset }: DerivationPoliciesSectionProps) {
  const { t } = useTranslation();
  const entries = delegationOptions(policies);
  return <section className="settings-section subsession-section" data-section="delegation-policies">
    <Group justify="space-between" className="subsession-section-head">
      <Group gap={8} wrap="nowrap">
        <h3 className="pi-settings-heading">{t("subsessions.policies.title")}</h3>
        <span className="subsession-count" data-policy-count={entries.length}>{entries.length}</span>
      </Group>
      <Group gap={6} wrap="nowrap">
        {changed ? <Button id="save-delegation-policies" size="compact-sm" variant="default" disabled={busy} onClick={onSave}>{t("subsessions.policies.save")}</Button> : null}
        <Button id="add-delegation-policy" size="compact-sm" variant="default" leftSection={<IconPlus size={14} />} disabled={busy} onClick={onAdd}>{t("subsessions.policies.create")}</Button>
      </Group>
    </Group>
    {error ? <InlineAlert id="delegation-policies-error" data-status="error">{error}</InlineAlert> : null}
    <div className="subsession-card">
      {entries.map(({ value: id }) => {
        const policy = policies[id];
        if (!policy) return null;
        const builtin = Object.hasOwn(builtinPolicies, id) ? builtinPolicies[id] : undefined;
        const overridden = builtin && Object.keys(delegationPolicyOverrides(policy, builtin)).length > 0;
        const description = delegationDescription(policy, id);
        return <article key={id} className="subsession-role-row" data-policy-row={id} data-builtin={Boolean(builtin) || undefined}>
          <div className="subsession-role-main">
            <Group gap={8} align="baseline">
              <code className="subsession-role-name" style={{ overflowWrap: "anywhere" }}>{id}</code>
              <span className="subsession-role-tag">{policy.scope === "main" ? t("subsessions.policy.main") : t("subsessions.policy.session")}</span>
              {builtin ? <span className="subsession-role-tag">{overridden ? t("subsessions.policies.modified") : t("subsessions.policies.builtin")}</span> : null}
            </Group>
            <div className="subsession-role-desc" title={description}>{description}</div>
            {policy.spawns ? <div className="subsession-role-meta">{policy.spawns.length ? t("subsessions.policies.limited", { roles: policy.spawns.join(t("subsessions.policies.separator")) }) : t("subsessions.policies.none")}</div> : null}
          </div>
          <Group gap={2} wrap="nowrap" className="subsession-role-actions">
            {overridden ? <Button size="compact-sm" variant="subtle" color="gray" data-action="reset-policy" disabled={busy} onClick={() => onReset(id)}>{t("subsessions.policies.restore")}</Button> : null}
            {!builtin ? <Button size="compact-sm" variant="subtle" color="red" data-action="delete-policy" disabled={busy} onClick={() => onDelete(id)}>{t("subsessions.policies.remove")}</Button> : null}
            <Button size="compact-sm" variant="subtle" color="gray" data-action="edit-policy" disabled={busy} onClick={() => onEdit(id)}>{t("subsessions.policies.edit")}</Button>
          </Group>
        </article>;
      })}
    </div>
  </section>;
}
