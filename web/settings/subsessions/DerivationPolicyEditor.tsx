import { useState } from "react";
import { ActionIcon } from "@mantine/core";
import { Button } from "@mantine/core";
import { Group } from "@mantine/core";
import { MultiSelect } from "@mantine/core";
import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { useSettingsEscapeHold } from "../select/use-settings-escape-hold.ts";
import { Stack } from "@mantine/core";
import { Text } from "@mantine/core";
import { Textarea } from "@mantine/core";
import { TextInput } from "@mantine/core";
import { IconChevronLeft } from "@tabler/icons-react";
import type { DelegationPolicy } from "../../../src/gateway/wire/web-types.ts";
import { DELEGATION_LABEL } from "../../sessions/delegation/delegation-constants.ts";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import type { DelegationPolicyEditorState } from "./subsession-types.ts";

type DerivationPolicyEditorProps = {
  editor: DelegationPolicyEditorState;
  policies: Readonly<Record<string, DelegationPolicy>>;
  roles: string[];
  onApply: (id: string, policy: DelegationPolicy) => void;
  onCancel: () => void;
};

export function DerivationPolicyEditor({ editor, policies, roles, onApply, onCancel }: DerivationPolicyEditorProps) {
  const original = editor.id === undefined ? undefined : editor.policy;
  const [id, setId] = useState(editor.id ?? "");
  const [description, setDescription] = useState(original?.description ?? "");
  const [prompt, setPrompt] = useState(original?.prompt ?? "");
  const [limited, setLimited] = useState(original?.spawns !== undefined);
  const [spawns, setSpawns] = useState([...(original?.spawns ?? [])]);
  const [error, setError] = useState("");
  const [spawnsOpen, setSpawnsOpen] = useState(false);
  useSettingsEscapeHold(spawnsOpen);

  const apply = () => {
    const name = editor.id ?? id.trim();
    if (!name) return setError("请填写档位 ID。");
    if (editor.id === undefined && Object.hasOwn(policies, name)) return setError(`档位 ${name} 已存在。`);
    if (!prompt.trim()) return setError("请填写委派提示词。");
    const summary = description.trim();
    onApply(name, { prompt, ...(summary || original?.description !== undefined ? { description: summary } : {}), ...(limited ? { spawns } : {}) });
  };

  return <Stack component="section" gap="md" id="delegation-policy-editor" data-mode={original ? "edit" : "create"}>
    <Group justify="space-between" wrap="nowrap">
      <Group gap={6} wrap="nowrap" className="subsession-editor-title">
        <ActionIcon variant="subtle" color="gray" aria-label="返回" onClick={onCancel}><IconChevronLeft size={18} /></ActionIcon>
        <span>{original ? "编辑" : "新建"}{DELEGATION_LABEL}</span>
      </Group>
      <Group gap={6} wrap="nowrap">
        <Button id="cancel-delegation-policy" variant="default" size="xs" onClick={onCancel}>取消</Button>
        <Button id="apply-delegation-policy" size="xs" onClick={apply}>应用</Button>
      </Group>
    </Group>
    <Text size="xs" c="dimmed">应用到草稿后即可在下拉选用，保存后生效。</Text>
    {error ? <InlineAlert id="delegation-policy-editor-error" data-status="error">{error}</InlineAlert> : null}
    <Stack gap="sm" p="md" className="subsession-card">
      <TextInput id="delegation-policy-id" label="档位 ID" placeholder="例如 scout" required value={id} readOnly={Boolean(original)}
        onChange={(event) => { setError(""); setId(event.currentTarget.value); }} />
      <TextInput id="delegation-policy-description" label="简介" placeholder="可选" value={description}
        onChange={(event) => setDescription(event.currentTarget.value)} />
      <Textarea id="delegation-policy-prompt" label="委派提示词" required autosize minRows={3} maxRows={10} value={prompt}
        onChange={(event) => { setError(""); setPrompt(event.currentTarget.value); }} />
      <SettingsSelect id="delegation-policy-spawns-mode" label="可派生的 Role" value={limited ? "limited" : ""}
        options={[{ value: "", label: "不限制" }, { value: "limited", label: "仅限指定" }]}
        onChange={(next) => setLimited(next === "limited")} />
      {limited ? <MultiSelect id="delegation-policy-spawns" label="允许的 Role" description="不选表示不能派生。" searchable
        data={roles} value={spawns} onChange={setSpawns}
        classNames={{ input: "pi-settings-select-input", dropdown: "pi-settings-select-dropdown", option: "pi-settings-select-option" }}
        comboboxProps={{ withinPortal: true, zIndex: 400, shadow: "md", middlewares: { flip: true, shift: true } }}
        onDropdownOpen={() => setSpawnsOpen(true)} onDropdownClose={() => setSpawnsOpen(false)}
        renderOption={({ option }) => <span data-policy-role={option.value}>{option.label}</span>}
        onKeyDown={(event) => { if (event.key === "Escape" && event.currentTarget.getAttribute("aria-expanded") === "true") event.stopPropagation(); }} /> : null}
    </Stack>
  </Stack>;
}
