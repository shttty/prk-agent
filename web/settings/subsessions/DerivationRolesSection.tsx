import { useTranslation } from "react-i18next";
import type { RoleConfig } from "./subsession-types.ts";
import { Button } from "@mantine/core";
import { Group } from "@mantine/core";
import { Text } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { roleSummary } from "./role-summary.ts";

const canonical = (role: RoleConfig | undefined) => JSON.stringify(Object.entries(role ?? {}).sort(([a], [b]) => a.localeCompare(b)));
const sameRole = (a: RoleConfig | undefined, b: RoleConfig | undefined) => canonical(a) === canonical(b);

type DerivationRolesSectionProps = { roles: Record<string, RoleConfig>; builtinRoles: Record<string, RoleConfig>; busy: boolean; error: string; onAdd: () => void; onEdit: (name: string) => void; onDelete: (name: string) => void };

export function DerivationRolesSection({ roles, builtinRoles, busy, error, onAdd, onEdit, onDelete }: DerivationRolesSectionProps) {
  const { t } = useTranslation();
  const entries = Object.entries(roles);
  return <section className="settings-section subsession-section" data-section="derivation-roles">
    <div className="subsession-section-head">
      <Group gap={8} wrap="nowrap">
        <h3 className="pi-settings-heading">Roles</h3>
        <span className="subsession-count" data-role-count={entries.length}>{entries.length}</span>
      </Group>
      <Button id="add-derivation-role" size="compact-sm" variant="default" leftSection={<IconPlus size={14} />} disabled={busy} onClick={onAdd}>{t("subsessions.roles.create")}</Button>
    </div>
    {error ? <InlineAlert id="derivation-roles-error" data-status="error">{error}</InlineAlert> : null}
    {entries.length === 0 ? (
      <div className="subsession-empty" data-empty="roles"><Text size="sm" c="dimmed">{t("subsessions.roles.empty")}</Text></div>
    ) : (
      <div className="subsession-card subsession-roles-list" id="derivation-roles-list">
        {entries.map(([name, role]) => {
          const builtin = Object.hasOwn(builtinRoles, name);
          const changed = builtin && !sameRole(role, builtinRoles[name]);
          return <article key={name} className="subsession-role-row" data-role-row={name} data-builtin={builtin || undefined}
            data-model={role.model || ""} data-tool-mode={role.toolMode || "default"} data-delegation={role.delegation || ""} data-override-count={Object.keys(role.capabilities || {}).length}>
            <div className="subsession-role-main">
              <div className="subsession-role-head">
                <code className="subsession-role-name" data-field="name">{name}</code>
                {builtin ? <span className="subsession-role-tag">{changed ? t("subsessions.roles.modified") : t("subsessions.roles.builtin")}</span> : null}
              </div>
              <div className="subsession-role-meta" data-field="summary">{roleSummary(role)}</div>
              {role.description ? <div className="subsession-role-desc" data-field="description" title={role.description}>{role.description}</div> : null}
            </div>
            <Group gap={2} wrap="nowrap" className="subsession-role-actions">
              {changed ? <Button size="compact-sm" variant="subtle" color="gray" data-action="reset-role" data-role={name} disabled={busy} onClick={() => onDelete(name)}>{t("subsessions.roles.restore")}</Button> : null}
              {!builtin ? <Button size="compact-sm" variant="subtle" color="red" data-action="delete-role" data-role={name} disabled={busy} onClick={() => onDelete(name)}>{t("subsessions.roles.remove")}</Button> : null}
              <Button size="compact-sm" variant="subtle" data-action="edit-role" data-role={name} disabled={busy} onClick={() => onEdit(name)}>{t("subsessions.roles.edit")}</Button>
            </Group>
          </article>;
        })}
      </div>
    )}
  </section>;
}
