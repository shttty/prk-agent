import { errorMessage } from "../../workbench/store/requests/error-message.ts";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useSessionEnvironment } from "./environment/use-session-environment.ts";
import { DirectoryPicker } from "../../instances/directory-picker/DirectoryPicker.tsx";
import { sessionTargetLabel } from "../sidebar/labels/session-target-label.ts";
import { targetMap } from "../sidebar/grouping/target-map.ts";
import { Stack } from "@mantine/core";
import { Text } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { Select } from "@mantine/core";
import { Loader } from "@mantine/core";
import { labelForTarget } from "../sidebar/labels/label-for-target.ts";
import { Group } from "@mantine/core";
import { TextInput } from "@mantine/core";
import { Button } from "@mantine/core";
import { FormError } from "../../design-system/form-error/FormError.tsx";
import { ConfigurationIssueNotice } from "../../instances/configuration-issue/ConfigurationIssueNotice.tsx";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import { useWorkbenchStore } from "../../workbench/subscription/use-workbench-store.ts";
import type { PublicExecutionTarget } from "../../../src/gateway/wire/web-types.ts";
import type { SessionRow } from "../../workbench/store/store-types.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import type { WorkbenchState } from "../../workbench/store/store-types.ts";
/** Rebuild a session on a chosen instance, or in a different directory on the current one. */
type RetargetDialogProps = { actions: WorkbenchActions; onClose: () => void; sessionRow: SessionRow | undefined; cwdOnly?: boolean };

export function RetargetDialog({ actions, onClose, sessionRow, cwdOnly = false }: RetargetDialogProps) {
  const { t } = useTranslation();
  const store = useWorkbenchStore();
  const targets: PublicExecutionTarget[] = useWorkbench((state: WorkbenchState) => state.targets);
  const availableTargets = targets.filter((target) => !sessionRow?.main || target.local);
  const recoveryMessage: string = useWorkbench((state: WorkbenchState) => state.session.recoveryMessage);
  const [selectedTarget, setSelectedTarget] = useState(() => (availableTargets.find((item) => item.id === sessionRow?.target)?.id ?? availableTargets[0]?.id ?? ""));
  const targetName = cwdOnly ? sessionRow?.target ?? "" : selectedTarget;
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const { targetConfig, configurationIssue, cwd, setCwd, loading, error, setError, directory, directoryOpen, setDirectoryOpen, browse, openDirectory, mountedRef } = useSessionEnvironment(actions, targetName, { sessionRow });
  const unchanged = cwdOnly && cwd.trim() === sessionRow?.cwd;
  const failure = cwdOnly ? t("sessionDialogs.retargetDialog.cwdFailed") : t("sessionDialogs.retargetDialog.targetFailed");

  async function submit() {
    if (!targetName || !cwd.trim() || unchanged || submitting) return;
    setSubmitting(true);
    setFailed(false);
    setError("");
    try {
      const result = await actions.recoverSession("new", { target: targetName, cwd: cwd.trim() });
      if (result !== false) onClose();
      else {
        setFailed(true);
        setError(store.getSnapshot().session.error || "");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : failure);
    } finally {
      if (mountedRef.current) setSubmitting(false);
    }
  }

  if (directoryOpen) return <DirectoryPicker directory={directory} onBrowse={browse} onBack={() => setDirectoryOpen(false)} onSelect={(path) => { setCwd(path); setDirectoryOpen(false); }} />;
  const current = [sessionRow && sessionTargetLabel(sessionRow, targetMap(targets)), sessionRow?.cwd].filter(Boolean).join(t("sessionDialogs.retargetDialog.separator"));
  const recoveryNote = errorMessage(sessionRow?.recovery).trim();
  return <Stack gap="md">
    {!cwdOnly && <Text size="sm" c="dimmed">{t("sessionDialogs.retargetDialog.previous", { current: current || "—" })}</Text>}
    {!cwdOnly && recoveryNote && <InlineAlert color="yellow" size="sm">{recoveryNote}</InlineAlert>}
    <Text size="sm">{cwdOnly ? t("sessionDialogs.retargetDialog.reset") : t("sessionDialogs.retargetDialog.warning")}</Text>
    {!cwdOnly && <Select id="retarget-target" label={t("sessionDialogs.retargetDialog.target")} data={availableTargets.map((item) => ({ value: item.id, label: labelForTarget(item) }))} value={targetName} onChange={(value) => setSelectedTarget(value || "")} rightSection={loading ? <Loader size="xs" aria-label={t("sessionDialogs.retargetDialog.loading")} /> : undefined} allowDeselect={false} disabled={submitting} />}
    <ConfigurationIssueNotice issue={configurationIssue} />
    <Group align="flex-end" wrap="nowrap"><TextInput id="retarget-cwd" flex={1} label={t("sessionDialogs.retargetDialog.cwd")} value={cwd} rightSection={cwdOnly && loading ? <Loader size="xs" aria-label={t("sessionDialogs.retargetDialog.loadingDirectory")} /> : undefined} readOnly disabled={loading || !targetConfig} /><Button id="browse-retarget-directory" variant="default" onClick={() => void openDirectory()} disabled={loading || !targetConfig || submitting}>{t("sessionDialogs.retargetDialog.browse")}</Button></Group>
    <FormError>{error || (failed ? recoveryMessage || failure : "")}</FormError>
    <Group justify="flex-end"><Button variant="default" onClick={onClose}>{t("sessionDialogs.retargetDialog.cancel")}</Button><Button id="confirm-retarget" onClick={() => void submit()} loading={submitting} disabled={loading || !targetConfig || !cwd.trim() || unchanged}>{cwdOnly ? t("sessionDialogs.retargetDialog.switch") : t("sessionDialogs.retargetDialog.continueHere")}</Button></Group>
  </Stack>;
}
