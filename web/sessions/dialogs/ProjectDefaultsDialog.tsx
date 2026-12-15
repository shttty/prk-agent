import { useTranslation } from "react-i18next";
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


type ProjectDefaultsDialogProps = { actions: WorkbenchActions; onClose: () => void; project?: ProjectPayload };

/** Create a standalone project or update an existing project's optional default instance and working directory. */
export function ProjectDefaultsDialog({ actions, onClose, project }: ProjectDefaultsDialogProps) {
  const { t } = useTranslation();
  const CLEAR_TARGET_BUTTON = { "aria-label": t("sessionDialogs.projectDefaultsDialog.clearTarget"), "data-action": "clear-project-target" };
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
      if (!trimmed) return setFormError(t("sessionDialogs.projectDefaultsDialog.required"));
      if (projects.some((item) => item.name === trimmed)) return setFormError(t("sessionDialogs.projectDefaultsDialog.duplicate", { trimmed }));
      setSaving(true);
      try {
        await actions.createProject({ name: trimmed, defaultTarget: nextTarget, defaultCwd: nextCwd });
        onClose();
      } catch (cause) {
        if (mountedRef.current) setFormError(cause instanceof Error ? cause.message : t("sessionDialogs.projectDefaultsDialog.createFailed"));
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
      if (mountedRef.current) setFormError(cause instanceof Error ? cause.message : t("sessionDialogs.projectDefaultsDialog.saveFailed"));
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
            label={t("sessionDialogs.projectDefaultsDialog.name")}
            value={name}
            maxLength={200}
            data-autofocus
            disabled={saving}
            onChange={(event) => { setName(event.currentTarget.value); setFormError(""); }}
          />
        )}
        {savedTargetMissing && (
          <InlineAlert color="yellow" title={t("sessionDialogs.projectDefaultsDialog.unavailable")}>
            {t("sessionDialogs.projectDefaultsDialog.missing", { savedTarget })}
          </InlineAlert>
        )}
        <Select
          id="project-default-target"
          label={t("sessionDialogs.projectDefaultsDialog.target")}
          placeholder={targets.length ? t("sessionDialogs.projectDefaultsDialog.unset") : t("sessionDialogs.projectDefaultsDialog.empty")}
          data={targets.map((item) => ({ value: item.id, label: labelForTarget(item) }))}
          value={targetName || null}
          clearable
          clearButtonProps={CLEAR_TARGET_BUTTON}
          onChange={(value) => {
            setPreferredCwd(undefined);
            setTargetName(value || "");
            setFormError("");
          }}
          rightSection={loading ? <Loader size="xs" aria-label={t("sessionDialogs.projectDefaultsDialog.loading")} /> : undefined}
          disabled={saving || !targets.length}
        />
        <ConfigurationIssueNotice issue={configurationIssue} />
        <Group align="flex-end" gap="xs" wrap="nowrap">
          <TextInput
            id="project-default-cwd"
            flex={1}
            label={t("sessionDialogs.projectDefaultsDialog.cwd")}
            placeholder={targetName ? t("sessionDialogs.projectDefaultsDialog.defaultDirectory") : t("sessionDialogs.projectDefaultsDialog.choose")}
            value={cwd}
            readOnly
            disabled={!targetName || loading || !targetConfig}
            rightSectionPointerEvents="all"
            rightSection={cwd && targetName && !loading ? (
              <CloseButton
                id="clear-project-cwd"
                data-action="clear-project-cwd"
                size="sm"
                aria-label={t("sessionDialogs.projectDefaultsDialog.clearDirectory")}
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
            {t("sessionDialogs.projectDefaultsDialog.browse")}
          </Button>
        </Group>
        {isEdit && <Text size="xs" c="dimmed">{t("sessionDialogs.projectDefaultsDialog.hint")}</Text>}
        <FormError id="project-defaults-error">{formError || error}</FormError>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose} disabled={saving}>{t("sessionDialogs.projectDefaultsDialog.cancel")}</Button>
          <Button
            id={isEdit ? "confirm-project-defaults" : "confirm-create-project"}
            data-action={isEdit ? "save-project-defaults" : "confirm-create-project"}
            type="submit"
            loading={saving}
            disabled={loading}
          >
            {isEdit ? t("sessionDialogs.projectDefaultsDialog.save") : t("sessionDialogs.projectDefaultsDialog.create")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
