import { sessionTitle } from "../session-title.ts";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import { text } from "../sidebar/text.ts";
import { sessionLabelById } from "../sidebar/labels/session-label-by-id.ts";
import { runDialogAction } from "./run-dialog-action.ts";
import { HolderChange } from "./HolderChange.tsx";
import { Text } from "@mantine/core";
import { Stack } from "@mantine/core";
import { Card } from "@mantine/core";
import { Group } from "@mantine/core";
import { Button } from "@mantine/core";
import { Select } from "@mantine/core";
import { FormError } from "../../design-system/form-error/FormError.tsx";
import type { SessionRow, SessionRows } from "../../workbench/store/store-types.ts";
import type { WorkbenchActions } from "../workbench-actions-types.ts";
import type { WorkbenchState } from "../../workbench/store/store-types.ts";

/** A session under `name` in the parent chain cannot become its parent (the Gateway refuses the cycle). */
function descendsFrom(sessions: SessionRows, candidate: string, name: string | undefined) {
  const seen = new Set<string>();
  for (let current = sessions.get(candidate)?.derivation?.owner; current && !seen.has(current); current = sessions.get(current)?.derivation?.owner) {
    if (current === name) return true;
    seen.add(current);
  }
  return false;
}

type DerivedSessionDialogProps = { actions: WorkbenchActions; onClose: () => void; sessionRow: SessionRow | undefined };

export function DerivedSessionDialog({ actions, onClose, sessionRow }: DerivedSessionDialogProps) {
  const { t } = useTranslation();
  const sessions: SessionRows = useWorkbench((state: WorkbenchState) => state.sessions);
  const managing = useWorkbench((state: WorkbenchState) => state.session.pending.has("sessionManaging"));
  const derivation = sessionRow?.derivation;
  const [owner, setOwner] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const others = [...sessions.values()].filter((entry) => !entry.main && entry.sessionId !== sessionRow?.sessionId && entry.sessionId !== derivation?.owner && !descendsFrom(sessions, entry.sessionId, sessionRow?.sessionId));
  const options = others.map((entry) => ({ value: entry.sessionId, label: t("sessionDialogs.derivedSessionDialog.option", { label: sessionTitle(entry), sessionId: entry.sessionId }) }));
  const source = sessionLabelById(sessions, derivation?.createdBy);
  const currentOwner = derivation?.owner ? sessionLabelById(sessions, derivation.owner) : t("sessionDialogs.derivedSessionDialog.user");
  const run = async (request: { action: "upgrade" } | { action: "transfer"; owner: string }) => {
    setError("");
    await runDialogAction(() => actions.manageSession(request), onClose, setError, t("sessionDialogs.derivedSessionDialog.unconfirmed"), t("sessionDialogs.derivedSessionDialog.failed"));
  };
  if (!derivation) return <Text size="sm" c="dimmed">{t("sessionDialogs.derivedSessionDialog.standalone")}</Text>;
  if (confirming) return <Stack gap="md" data-stage="confirm-transfer">
    <Text size="sm">{t("sessionDialogs.derivedSessionDialog.parent")}</Text>
    <HolderChange role="owner" from={derivation.owner ? { sessionId: derivation.owner, label: currentOwner } : null} to={{ sessionId: owner, label: sessionLabelById(sessions, owner) }} />
    <Text size="xs" c="dimmed">{t("sessionDialogs.derivedSessionDialog.hint")}</Text>
    <FormError>{error}</FormError>
    <Group justify="flex-end">
      <Button data-action="cancel" variant="default" onClick={() => setConfirming(false)}>{t("sessionDialogs.derivedSessionDialog.back")}</Button>
      <Button id="confirm-transfer" loading={managing} disabled={managing} onClick={() => void run({ action: "transfer", owner })}>{t("sessionDialogs.derivedSessionDialog.transfer")}</Button>
    </Group>
  </Stack>;
  return <Stack gap="md" data-stage="manage">
    <Card withBorder padding="sm">
      <Stack gap={4}>
        <Text size="sm" fw={600}>{t("sessionDialogs.derivedSessionDialog.details")}</Text>
        <Text size="xs" c="dimmed">{t("sessionDialogs.derivedSessionDialog.origin", { source, currentOwner })}</Text>
        {derivation.pendingOwner ? <Text size="xs" data-field="pending-owner" data-session-id={derivation.pendingOwner}>{t("sessionDialogs.derivedSessionDialog.pending", { owner: sessionLabelById(sessions, derivation.pendingOwner) })}</Text> : null}
        <Text size="xs" c="dimmed">{t("sessionDialogs.derivedSessionDialog.lifecycle", { lifecycle: text(derivation.lifecycle) || "—", phase: text(derivation.phase) || "—", model: text(derivation.model) || "—" })}</Text>
        {text(derivation.task) && <Text size="xs" c="dimmed" lineClamp={3}>{t("sessionDialogs.derivedSessionDialog.task", { task: text(derivation.task) })}</Text>}
      </Stack>
    </Card>
    <Group justify="space-between" align="flex-end">
      <Text size="sm">{t("sessionDialogs.derivedSessionDialog.takeover")}</Text>
      <Button id="upgrade-derived-session" onClick={() => void run({ action: "upgrade" })} loading={managing} disabled={managing}>{t("sessionDialogs.derivedSessionDialog.upgrade")}</Button>
    </Group>
    <Select id="derived-owner" label={t("sessionDialogs.derivedSessionDialog.recipient")} placeholder={options.length ? t("sessionDialogs.derivedSessionDialog.choose") : t("sessionDialogs.derivedSessionDialog.empty")} data={options} value={owner} onChange={(value) => setOwner(value || "")} disabled={!options.length || managing} />
    <Button id="transfer-derived-session" variant="light" disabled={!owner || managing} onClick={() => setConfirming(true)}>{t("sessionDialogs.derivedSessionDialog.forward")}</Button>
    <FormError>{error}</FormError>
  </Stack>;
}
