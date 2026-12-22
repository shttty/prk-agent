import { builtinDescription } from "../../sessions/delegation/delegation-constants.ts";
import { useTranslation } from "react-i18next";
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
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import type { DelegationPolicyEditorState } from "./subsession-types.ts";

type DerivationPolicyEditorProps = {
  editor: DelegationPolicyEditorState;
  builtin: boolean;
  policies: Readonly<Record<string, DelegationPolicy>>;
  roles: string[];
  onApply: (id: string, policy: DelegationPolicy) => void;
  onCancel: () => void;
};

export function DerivationPolicyEditor({ editor, builtin, policies, roles, onApply, onCancel }: DerivationPolicyEditorProps) {
  const { t } = useTranslation();
  const original = editor.id === undefined ? undefined : editor.policy;
  const [id, setId] = useState(editor.id ?? "");
  const [scope, setScope] = useState<DelegationPolicy["scope"]>(original?.scope ?? "session");
  const [description, setDescription] = useState(original?.description ?? "");
  const [prompt, setPrompt] = useState(original?.prompt ?? "");
  const [limited, setLimited] = useState(original?.spawns !== undefined);
  const [spawns, setSpawns] = useState([...(original?.spawns ?? [])]);
  const [error, setError] = useState("");
  const [spawnsOpen, setSpawnsOpen] = useState(false);
  useSettingsEscapeHold(spawnsOpen);

  const apply = () => {
    const name = editor.id ?? id.trim();
    if (!name) return setError(t("subsessions.policy.missingId"));
    if (editor.id === undefined && Object.hasOwn(policies, name)) return setError(t("subsessions.policy.duplicate", { name }));
    if (!prompt.trim()) return setError(t("subsessions.policy.missingPrompt"));
    const summary = description.trim();
    onApply(name, { scope, prompt, ...(summary || original?.description !== undefined ? { description: summary } : {}), ...(limited ? { spawns } : {}) });
  };

  return <Stack component="section" gap="md" id="delegation-policy-editor" data-mode={original ? "edit" : "create"}>
    <Group justify="space-between" wrap="nowrap">
      <Group gap={6} wrap="nowrap" className="subsession-editor-title">
        <ActionIcon variant="subtle" color="gray" aria-label={t("subsessions.policy.back")} onClick={onCancel}><IconChevronLeft size={18} /></ActionIcon>
        <span>{original ? t("subsessions.policy.edit") : t("subsessions.policy.create")}</span>
      </Group>
      <Group gap={6} wrap="nowrap">
        <Button id="cancel-delegation-policy" variant="default" size="xs" onClick={onCancel}>{t("subsessions.policy.cancel")}</Button>
        <Button id="apply-delegation-policy" size="xs" onClick={apply}>{t("subsessions.policy.apply")}</Button>
      </Group>
    </Group>
    <Text size="xs" c="dimmed">{t("subsessions.policy.hint")}</Text>
    {error ? <InlineAlert id="delegation-policy-editor-error" data-status="error">{error}</InlineAlert> : null}
    <Stack gap="sm" p="md" className="subsession-card">
      <TextInput id="delegation-policy-id" label={t("subsessions.policy.id")} placeholder={t("subsessions.policy.example")} required value={id} readOnly={Boolean(original)}
        onChange={(event) => { setError(""); setId(event.currentTarget.value); }} />
      <SettingsSelect id="delegation-policy-scope" label={t("subsessions.policy.scope")} value={scope} disabled={builtin}
        options={[{ value: "session", label: t("subsessions.policy.session") }, { value: "main", label: t("subsessions.policy.main") }]}
        onChange={(next) => setScope(next === "main" ? "main" : "session")} />
      <TextInput id="delegation-policy-description" label={t("subsessions.policy.description")} placeholder={builtinDescription(id) ?? t("subsessions.policy.optional")} value={description}
        onChange={(event) => setDescription(event.currentTarget.value)} />
      <Textarea id="delegation-policy-prompt" label={t("subsessions.policy.prompt")} required autosize minRows={3} maxRows={10} value={prompt}
        onChange={(event) => { setError(""); setPrompt(event.currentTarget.value); }} />
      <SettingsSelect id="delegation-policy-spawns-mode" label={t("subsessions.policy.roles")} value={limited ? "limited" : ""}
        options={[{ value: "", label: t("subsessions.policy.unlimited") }, { value: "limited", label: t("subsessions.policy.limited") }]}
        onChange={(next) => setLimited(next === "limited")} />
      {limited ? <MultiSelect id="delegation-policy-spawns" label={t("subsessions.policy.allowed")} description={t("subsessions.policy.spawnHint")} searchable
        data={roles} value={spawns} onChange={setSpawns}
        classNames={{ input: "pi-settings-select-input", dropdown: "pi-settings-select-dropdown", option: "pi-settings-select-option" }}
        comboboxProps={{ withinPortal: true, zIndex: 400, shadow: "md", middlewares: { flip: true, shift: true } }}
        onDropdownOpen={() => setSpawnsOpen(true)} onDropdownClose={() => setSpawnsOpen(false)}
        renderOption={({ option }) => <span data-policy-role={option.value}>{option.label}</span>}
        onKeyDown={(event) => { if (event.key === "Escape" && event.currentTarget.getAttribute("aria-expanded") === "true") event.stopPropagation(); }} /> : null}
    </Stack>
  </Stack>;
}
