import { useMemo, useState, type FormEvent } from "react";
import { Button, CloseButton, Group, Loader, Select, Stack, Text, TextInput } from "@mantine/core";
import type { ProjectSnapshot, PublicExecutionTarget } from "../../../src/gateway/wire/web-types.ts";
import { FormError } from "../../design-system/form-error/FormError.tsx";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { ConfigurationIssueNotice } from "../../instances/configuration-issue/ConfigurationIssueNotice.tsx";
import { DirectoryPicker } from "../../instances/directory-picker/DirectoryPicker.tsx";
import type { WorkbenchState } from "../../workbench/store/store-types.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import { labelForTarget } from "../sidebar/labels/label-for-target.ts";
import type { ProjectPayload } from "../sidebar/sidebar-types.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import { useSessionEnvironment } from "./environment/use-session-environment.ts";

const CLEAR_TARGET_BUTTON = { "aria-label": "清除默认实例", "data-action": "clear-project-target" };

type ProjectDefaultsDialogProps = { actions: WorkbenchActions; onClose: () => void; project?: ProjectPayload };

/** Create a standalone project or update an existing project's optional default instance and working directory. */
export function ProjectDefaultsDialog({ actions, onClose, project }: ProjectDefaultsDialogProps) {
  const isEdit = Boolean(project);
  const projects: ProjectSnapshot[] = useWorkbench((state: WorkbenchState) => state.projects);
  const targetList: PublicExecutionTarget[] = useWorkbench((state: WorkbenchState) => state.targets);
  const targets = useMemo(
    () => [...targetList].sort((left, right) => Number(right.local === true) - Number(left.local === true)),
    [targetList],
  );
  const currentProject = project ? projects.find((item) => item.id === project.id) : undefined;
  const savedTarget = currentProject?.defaultTarget ?? "";
  const savedTargetMissing = Boolean(savedTarget) && !targets.some((item) => item.id === savedTarget);
  const [name, setName] = useState("");
  const [targetName, setTargetName] = useState(() => (savedTargetMissing ? "" : savedTarget));
  const [preferredCwd, setPreferredCwd] = useState<string | null | undefined>(() => {
    if (!isEdit || !savedTarget || savedTargetMissing) return undefined;
    return currentProject?.defaultCwd ?? null;
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const { targetConfig, configurationIssue, cwd, setCwd, loading, error, setError, directory, directoryOpen, setDirectoryOpen, browse, openDirectory, mountedRef } = useSessionEnvironment(actions, targetName, {
    optional: true,
    preferredCwd,
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving || loading) return;
    setFormError("");
    setError("");
    const nextTarget = targetName || null;
    const nextCwd = nextTarget && cwd.trim() ? cwd.trim() : null;
    if (!isEdit) {
      const trimmed = name.trim();
      if (!trimmed) return setFormError("项目名称不能为空。");
      if (projects.some((item) => item.name === trimmed)) return setFormError(`已有活跃项目「${trimmed}」。`);
      setSaving(true);
      try {
        await actions.createProject({ name: trimmed, defaultTarget: nextTarget, defaultCwd: nextCwd });
        onClose();
      } catch (cause) {
        if (mountedRef.current) setFormError(cause instanceof Error ? cause.message : "新建项目失败。");
      } finally {
        if (mountedRef.current) setSaving(false);
      }
      return;
    }
    if (!project) return;
    setSaving(true);
    try {
      await actions.updateProjectDefaults(project.id, { defaultTarget: nextTarget, defaultCwd: nextCwd });
      onClose();
    } catch (cause) {
      if (mountedRef.current) setFormError(cause instanceof Error ? cause.message : "默认目录保存失败。");
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  }

  if (directoryOpen) {
    return (
      <DirectoryPicker
        directory={directory}
        onBrowse={browse}
        onBack={() => setDirectoryOpen(false)}
        onSelect={(path) => {
          setPreferredCwd(path);
          setCwd(path);
          setDirectoryOpen(false);
        }}
      />
    );
  }

  return (
    <form onSubmit={(event) => void submit(event)}>
      <Stack gap="md">
        {!isEdit && (
          <TextInput
            id="project-name-input"
            label="项目名称"
            value={name}
            maxLength={200}
            data-autofocus
            disabled={saving}
            onChange={(event) => { setName(event.currentTarget.value); setFormError(""); }}
          />
        )}
        {savedTargetMissing && (
          <InlineAlert color="yellow" title="原默认实例已不可用">
            实例「{savedTarget}」不在当前配置中；可重新选择实例，或直接保存以清空默认设置。
          </InlineAlert>
        )}
        <Select
          id="project-default-target"
          label="默认实例（可选）"
          placeholder={targets.length ? "不预设" : "暂无可用实例"}
          data={targets.map((item) => ({ value: item.id, label: labelForTarget(item) }))}
          value={targetName || null}
          clearable
          clearButtonProps={CLEAR_TARGET_BUTTON}
          onChange={(value) => {
            setPreferredCwd(undefined);
            setTargetName(value || "");
            setFormError("");
          }}
          rightSection={loading ? <Loader size="xs" aria-label="正在读取实例配置" /> : undefined}
          disabled={saving || !targets.length}
        />
        <ConfigurationIssueNotice issue={configurationIssue} />
        <Group align="flex-end" gap="xs" wrap="nowrap">
          <TextInput
            id="project-default-cwd"
            flex={1}
            label="默认工作目录（可选）"
            placeholder={targetName ? "留空则使用实例默认目录" : "请先选择默认实例"}
            value={cwd}
            readOnly
            disabled={!targetName || loading || !targetConfig}
            rightSectionPointerEvents="all"
            rightSection={cwd && targetName && !loading ? (
              <CloseButton
                id="clear-project-cwd"
                data-action="clear-project-cwd"
                size="sm"
                aria-label="清除默认工作目录"
                onClick={() => { setPreferredCwd(null); setCwd(""); }}
                disabled={saving}
              />
            ) : null}
          />
          <Button
            id="browse-project-directory"
            data-action="browse-project-directory"
            variant="default"
            onClick={() => void openDirectory()}
            disabled={!targetName || loading || !targetConfig}
          >
            浏览
          </Button>
        </Group>
        {isEdit && <Text size="xs" c="dimmed">只影响后续在该项目下新建的会话，不修改已有会话。</Text>}
        <FormError id="project-defaults-error">{formError || error}</FormError>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose} disabled={saving}>取消</Button>
          <Button
            id={isEdit ? "confirm-project-defaults" : "confirm-create-project"}
            data-action={isEdit ? "save-project-defaults" : "confirm-create-project"}
            type="submit"
            loading={saving}
            disabled={loading}
          >
            {isEdit ? "保存" : "创建项目"}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
