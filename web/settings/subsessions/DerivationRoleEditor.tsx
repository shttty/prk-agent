import { useTranslation } from "react-i18next";
import type { CapabilityCatalog } from "../capabilities/capability-types.ts";
import type { DerivationDraft, ModelOption, RoleConfig, RoleEditorState } from "./subsession-types.ts";
import type { ReactNode } from "react";
import { useState } from "react";
import { ActionIcon } from "@mantine/core";
import { Button } from "@mantine/core";
import { Group } from "@mantine/core";
import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { SimpleGrid } from "@mantine/core";
import { Textarea } from "@mantine/core";
import { TextInput } from "@mantine/core";
import { IconChevronLeft } from "@tabler/icons-react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { delegationSelectOptions } from "../select/delegation-select-options.ts";
import { modelSelectOptions } from "../select/model-select-options.ts";
import { ALL_THINKING } from "../select/thinking-constants.ts";
import { policiesForScope } from "../../sessions/delegation/delegation-constants.ts";
import { DelegationHint } from "../../sessions/delegation/DelegationHint.tsx";
import { CapabilityOverrides } from "./CapabilityOverrides.tsx";

const GRID = { base: 1, sm: 2 };

function EditorGroup({ title, children }: { title: string; children: ReactNode }) {
  return <div className="subsession-group">
    <h4 className="pi-settings-heading">{title}</h4>
    <div className="subsession-card">{children}</div>
  </div>;
}

type RoleDraft = { name: string; description: string; model: string; thinkingLevel: string; toolMode: string; isolated: string; delegation: string; spawnsLimited: string; spawns: string; instructions: string; capabilities: Record<string, boolean> };

type DerivationRoleEditorProps = {
  editor: RoleEditorState; existingNames: string[]; models: readonly ModelOption[]; policies: DerivationDraft["delegationPolicies"]; catalog: CapabilityCatalog | null; busy: boolean; saving: boolean; error: string;
  onSave: (name: string, role: RoleConfig, originalName: string) => void; onCancel: () => void;
};

export function DerivationRoleEditor({ editor, existingNames, models, policies: allPolicies, catalog, busy, saving, error, onSave, onCancel }: DerivationRoleEditorProps) {
  const { t } = useTranslation();
  const policies = policiesForScope(allPolicies, "session");
  const [draft, setDraft] = useState<RoleDraft>(() => ({
    name: editor.name || "",
    description: editor.role?.description || "",
    model: editor.role?.model || "",
    thinkingLevel: editor.role?.thinkingLevel || "",
    toolMode: editor.role?.toolMode || "",
    isolated: editor.role?.isolated === true ? "true" : editor.role?.isolated === false ? "false" : "",
    delegation: editor.role?.delegation || "",
    spawnsLimited: editor.role?.spawns ? "limited" : "",
    spawns: (editor.role?.spawns || []).join(", "),
    instructions: editor.role?.instructions || "",
    capabilities: { ...(editor.role?.capabilities || {}) },
  }));
  const [localError, setLocalError] = useState("");
  const update = (patch: Partial<RoleDraft>) => { setLocalError(""); setDraft((current) => ({ ...current, ...patch })); };

  const modelOptions = modelSelectOptions(models, draft.model, t("subsessions.role.parentModel"));
  const selectedModel = models.find((item) => item.value === draft.model);
  const supportedLevels = draft.model
    ? (selectedModel?.thinkingLevels || (draft.thinkingLevel ? [draft.thinkingLevel] : ALL_THINKING))
    : ALL_THINKING;
  const thinkingOptions = [{ value: "", label: t("subsessions.role.parentThinking") }, ...supportedLevels.map((level) => ({ value: level, label: level }))];

  const handleModelChange = (nextModel: string) => {
    const nextEntry = models.find((item) => item.value === nextModel);
    const nextLevels: readonly string[] = nextModel ? (nextEntry?.thinkingLevels || []) : ALL_THINKING;
    const keepThinking = !draft.thinkingLevel || nextLevels.includes(draft.thinkingLevel);
    update({ model: nextModel, ...(keepThinking ? {} : { thinkingLevel: "" }) });
  };

  const canSpawn = draft.spawnsLimited !== "limited" || draft.spawns.split(/[\s,，]+/).some(Boolean);
  const submit = () => {
    const name = draft.name.trim();
    if (!name) return setLocalError(t("subsessions.role.missingName"));
    if (name !== editor.originalName && existingNames.includes(name)) return setLocalError(t("subsessions.role.duplicate", { name }));
    const rolePayload: RoleConfig = {
      ...(draft.description.trim() ? { description: draft.description.trim() } : {}),
      ...(draft.model ? { model: draft.model } : {}),
      ...(draft.thinkingLevel ? { thinkingLevel: draft.thinkingLevel } : {}),
      ...(draft.toolMode === "code" || draft.toolMode === "direct" ? { toolMode: draft.toolMode } : {}),
      ...(draft.isolated === "true" ? { isolated: true } : draft.isolated === "false" ? { isolated: false } : {}),
      ...(canSpawn && draft.delegation ? { delegation: draft.delegation } : {}),
      ...(draft.spawnsLimited === "limited" ? { spawns: draft.spawns.split(/[\s,，]+/).filter(Boolean) } : {}),
      ...(draft.instructions.trim() ? { instructions: draft.instructions } : {}),
      ...(Object.keys(draft.capabilities).length ? { capabilities: draft.capabilities } : {}),
    };
    onSave(name, rolePayload, editor.originalName);
  };

  return <section className="settings-section subsession-section" data-section="derivation-roles">
    <div id="derivation-role-editor" className="subsession-role-editor" data-mode={editor.mode} data-role={editor.originalName || ""}>
      <div className="subsession-editor-head">
        <div className="subsession-editor-title">
          <ActionIcon variant="subtle" color="gray" aria-label={t("subsessions.role.back")} disabled={busy} onClick={onCancel}><IconChevronLeft size={18} /></ActionIcon>
          <span>{editor.mode === "create" ? t("subsessions.role.create") : t("subsessions.role.edit")}</span>
          {editor.originalName ? <code>{editor.originalName}</code> : null}
        </div>
        <Group gap={6} wrap="nowrap">
          <Button id="cancel-derivation-role" variant="default" size="xs" disabled={busy} onClick={onCancel}>{t("subsessions.role.cancel")}</Button>
          <Button id="save-derivation-role" size="xs" loading={saving} disabled={busy} onClick={submit}>{t("subsessions.role.save")}</Button>
        </Group>
      </div>
      {localError || error ? <InlineAlert id="derivation-role-error" data-status="error">{localError || error}</InlineAlert> : null}
      <EditorGroup title={t("subsessions.role.identity")}>
        <SimpleGrid cols={GRID} spacing="md" verticalSpacing="sm" p="md">
          <TextInput id="role-name" label={t("subsessions.role.name")} placeholder={t("subsessions.role.example")} value={draft.name} disabled={busy || editor.builtin}
            onChange={(event) => update({ name: event.currentTarget.value })} required />
          <TextInput id="role-description" label={t("subsessions.role.description")} placeholder={t("subsessions.role.optional")} value={draft.description} disabled={busy}
            onChange={(event) => update({ description: event.currentTarget.value })} />
          <Textarea id="role-instructions" className="subsession-grid-full" label={t("subsessions.role.prompt")} placeholder={editor.builtin ? t("subsessions.role.builtinPrompt") : t("subsessions.role.defaultPrompt")}
            autosize minRows={2} maxRows={6} value={draft.instructions} disabled={busy}
            onChange={(event) => update({ instructions: event.currentTarget.value })} />
        </SimpleGrid>
      </EditorGroup>
      <EditorGroup title={t("subsessions.role.execution")}>
        <SimpleGrid cols={GRID} spacing="md" verticalSpacing="sm" p="md">
          <SettingsSelect id="role-model" label={t("subsessions.role.model")} value={draft.model} disabled={busy} searchable nothingFoundMessage={t("subsessions.role.noMatch")}
            options={modelOptions} onChange={handleModelChange} />
          <SettingsSelect id="role-thinking" label={t("subsessions.role.thinking")} value={draft.thinkingLevel}
            disabled={busy || (Boolean(draft.model) && supportedLevels.length === 0)}
            options={thinkingOptions} onChange={(thinkingLevel) => update({ thinkingLevel })} />
          <SettingsSelect id="role-tool-mode" label={t("subsessions.role.tool")} value={draft.toolMode} disabled={busy}
            options={[{ value: "", label: t("subsessions.role.defaultTool") }, { value: "code", label: "code" }, { value: "direct", label: "direct" }]}
            onChange={(toolMode) => update({ toolMode })} />
          <SettingsSelect id="role-isolated" label={t("subsessions.role.isolation")} value={draft.isolated} disabled={busy}
            options={[{ value: "", label: t("subsessions.role.defaultIsolation") }, { value: "true", label: t("subsessions.role.on") }, { value: "false", label: t("subsessions.role.off") }]}
            onChange={(isolated) => update({ isolated })} />
        </SimpleGrid>
      </EditorGroup>
      <EditorGroup title={t("subsessions.role.delegation")}>
        <SimpleGrid cols={GRID} spacing="md" verticalSpacing="sm" p="md">
          <SettingsSelect id="role-spawns-limited" label={t("subsessions.role.roles")} value={draft.spawnsLimited} disabled={busy}
            options={[{ value: "", label: editor.builtin ? t("subsessions.role.builtin") : t("subsessions.role.unlimited") }, { value: "limited", label: t("subsessions.role.limited") }]}
            onChange={(spawnsLimited) => update({ spawnsLimited })} />
          {draft.spawnsLimited === "limited" ? <TextInput id="role-spawns" label={t("subsessions.role.allowed")} placeholder={t("subsessions.role.spawnHint")} value={draft.spawns} disabled={busy}
            onChange={(event) => update({ spawns: event.currentTarget.value })} /> : null}
          {canSpawn ? <SettingsSelect id="role-delegation" className="subsession-grid-start" label={t("subsessions.role.delegationLabel")} value={draft.delegation} disabled={busy}
            options={delegationSelectOptions({ policies, current: draft.delegation, allowUnset: true })} inputWrapperOrder={["label", "input", "description", "error"]}
            description={<DelegationHint id="role-delegation-hint" level={draft.delegation} policies={policies} />}
            onChange={(delegation) => update({ delegation })} /> : null}
        </SimpleGrid>
      </EditorGroup>
      <EditorGroup title={t("subsessions.role.capabilities")}>
        <CapabilityOverrides id="role-capabilities" scope={draft.name.trim() || t("subsessions.role.scope")} fallback={t("subsessions.role.fallback")} catalog={catalog}
          capabilities={draft.capabilities} disabled={busy} onChange={(capabilities) => update({ capabilities })} />
      </EditorGroup>
    </div>
  </section>;
}
