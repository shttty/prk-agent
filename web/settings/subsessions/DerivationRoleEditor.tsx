import type { CapabilityCatalog } from "../capabilities/capability-types.ts";
import type { DerivationDraft, ModelOption, RoleConfig, RoleEditorState } from "./subsession-types.ts";
import type { ReactNode } from "react";
import { useState } from "react";
import { ActionIcon } from "@mantine/core";
import { Button } from "@mantine/core";
import { Group } from "@mantine/core";
import { NativeSelect } from "@mantine/core";
import { SimpleGrid } from "@mantine/core";
import { Textarea } from "@mantine/core";
import { TextInput } from "@mantine/core";
import { IconChevronLeft } from "@tabler/icons-react";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { DELEGATION_LABEL, DELEGATION_UNSET, delegationOptions } from "../../sessions/delegation/delegation-constants.ts";
import { DelegationHint } from "../../sessions/delegation/DelegationHint.tsx";
import { CapabilityOverrides } from "./CapabilityOverrides.tsx";

const GRID = { base: 1, sm: 2 };

function EditorGroup({ title, children }: { title: string; children: ReactNode }) {
  return <div className="subsession-group">
    <h4 className="pi-settings-heading">{title}</h4>
    <div className="subsession-card">{children}</div>
  </div>;
}

const ALL_THINKING = ["off", "minimal", "low", "medium", "high", "xhigh"];

type RoleDraft = { name: string; description: string; model: string; thinkingLevel: string; toolMode: string; isolated: string; delegation: string; spawnsLimited: string; spawns: string; instructions: string; capabilities: Record<string, boolean> };

type DerivationRoleEditorProps = {
  editor: RoleEditorState; existingNames: string[]; models: readonly ModelOption[]; policies: DerivationDraft["delegationPolicies"]; catalog: CapabilityCatalog | null; busy: boolean; saving: boolean; error: string;
  onSave: (name: string, role: RoleConfig, originalName: string) => void; onCancel: () => void;
};

export function DerivationRoleEditor({ editor, existingNames, models, policies, catalog, busy, saving, error, onSave, onCancel }: DerivationRoleEditorProps) {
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

  const modelOptions: { value: string; label: string }[] = [{ value: "", label: "跟随父会话" }];
  if (draft.model && !models.some((item) => item.value === draft.model)) {
    modelOptions.push({ value: draft.model, label: draft.model });
  }
  for (const model of models) {
    modelOptions.push({ value: model.value, label: model.provider ? `${model.label || model.value} · ${model.provider}` : (model.label || model.value) });
  }
  const selectedModel = models.find((item) => item.value === draft.model);
  const supportedLevels = draft.model
    ? (selectedModel?.thinkingLevels || (draft.thinkingLevel ? [draft.thinkingLevel] : ALL_THINKING))
    : ALL_THINKING;
  const thinkingOptions = [{ value: "", label: "跟随父会话" }, ...supportedLevels.map((level) => ({ value: level, label: level }))];

  const handleModelChange = (nextModel: string) => {
    const nextEntry = models.find((item) => item.value === nextModel);
    const nextLevels = nextModel ? (nextEntry?.thinkingLevels || []) : ALL_THINKING;
    const keepThinking = !draft.thinkingLevel || nextLevels.includes(draft.thinkingLevel);
    update({ model: nextModel, ...(keepThinking ? {} : { thinkingLevel: "" }) });
  };

  const canSpawn = draft.spawnsLimited !== "limited" || draft.spawns.split(/[\s,，]+/).some(Boolean);
  const submit = () => {
    const name = draft.name.trim();
    if (!name) return setLocalError("请填写 Role 标识名。");
    if (name !== editor.originalName && existingNames.includes(name)) return setLocalError(`Role "${name}" 已存在。`);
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
          <ActionIcon variant="subtle" color="gray" aria-label="返回" disabled={busy} onClick={onCancel}><IconChevronLeft size={18} /></ActionIcon>
          <span>{editor.mode === "create" ? "新建 Role" : "编辑 Role"}</span>
          {editor.originalName ? <code>{editor.originalName}</code> : null}
        </div>
        <Group gap={6} wrap="nowrap">
          <Button id="cancel-derivation-role" variant="default" size="xs" disabled={busy} onClick={onCancel}>取消</Button>
          <Button id="save-derivation-role" size="xs" loading={saving} disabled={busy} onClick={submit}>保存</Button>
        </Group>
      </div>
      {localError || error ? <InlineAlert id="derivation-role-error" data-status="error">{localError || error}</InlineAlert> : null}
      <EditorGroup title="身份与提示词">
        <SimpleGrid cols={GRID} spacing="md" verticalSpacing="sm" p="md">
          <TextInput id="role-name" label="Role 标识名" placeholder="例如 scout" value={draft.name} disabled={busy || editor.builtin}
            onChange={(event) => update({ name: event.currentTarget.value })} required />
          <TextInput id="role-description" label="简介" placeholder="可选" value={draft.description} disabled={busy}
            onChange={(event) => update({ description: event.currentTarget.value })} />
          <Textarea id="role-instructions" className="subsession-grid-full" label="角色提示词" placeholder={editor.builtin ? "留空则使用角色内置或全局提示词" : "留空则使用默认子会话提示词"}
            autosize minRows={2} maxRows={6} value={draft.instructions} disabled={busy}
            onChange={(event) => update({ instructions: event.currentTarget.value })} />
        </SimpleGrid>
      </EditorGroup>
      <EditorGroup title="执行">
        <SimpleGrid cols={GRID} spacing="md" verticalSpacing="sm" p="md">
          <NativeSelect id="role-model" label="模型" value={draft.model} disabled={busy}
            data={modelOptions} onChange={(event) => handleModelChange(event.currentTarget.value)} />
          <NativeSelect id="role-thinking" label="思考档" value={draft.thinkingLevel}
            disabled={busy || (Boolean(draft.model) && supportedLevels.length === 0)}
            data={thinkingOptions} onChange={(event) => update({ thinkingLevel: event.currentTarget.value })} />
          <NativeSelect id="role-tool-mode" label="工具档位" value={draft.toolMode} disabled={busy}
            data={[{ value: "", label: "跟随默认" }, { value: "code", label: "code" }, { value: "direct", label: "direct" }]}
            onChange={(event) => update({ toolMode: event.currentTarget.value })} />
          <NativeSelect id="role-isolated" label="Worktree 隔离" value={draft.isolated} disabled={busy}
            data={[{ value: "", label: "跟随默认" }, { value: "true", label: "开启" }, { value: "false", label: "关闭" }]}
            onChange={(event) => update({ isolated: event.currentTarget.value })} />
        </SimpleGrid>
      </EditorGroup>
      <EditorGroup title="委派与派生">
        <SimpleGrid cols={GRID} spacing="md" verticalSpacing="sm" p="md">
          <NativeSelect id="role-spawns-limited" label="可派生的 Role" value={draft.spawnsLimited} disabled={busy}
            data={[{ value: "", label: editor.builtin ? "使用内置默认" : "不限制" }, { value: "limited", label: "仅限指定" }]}
            onChange={(event) => update({ spawnsLimited: event.currentTarget.value })} />
          {draft.spawnsLimited === "limited" ? <TextInput id="role-spawns" label="允许的 Role 名" placeholder="逗号分隔；留空表示不能派生" value={draft.spawns} disabled={busy}
            onChange={(event) => update({ spawns: event.currentTarget.value })} /> : null}
          {canSpawn ? <NativeSelect id="role-delegation" className="subsession-grid-start" label={DELEGATION_LABEL} value={draft.delegation} disabled={busy}
            data={[{ value: "", label: DELEGATION_UNSET.name }, ...delegationOptions(policies)]} inputWrapperOrder={["label", "input", "description", "error"]}
            description={<DelegationHint id="role-delegation-hint" level={draft.delegation} policies={policies} />}
            onChange={(event) => update({ delegation: event.currentTarget.value })} /> : null}
        </SimpleGrid>
      </EditorGroup>
      <EditorGroup title="能力">
        <CapabilityOverrides id="role-capabilities" scope={draft.name.trim() || "新 Role"} fallback="未覆写，跟随全局默认" catalog={catalog}
          capabilities={draft.capabilities} disabled={busy} onChange={(capabilities) => update({ capabilities })} />
      </EditorGroup>
    </div>
  </section>;
}
