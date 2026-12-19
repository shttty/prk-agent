import { useTranslation } from "react-i18next";
import { Button, Card, Group, Text } from "@mantine/core";
import { SshFields } from "./ssh/SshFields.tsx";
import type { SshDraft } from "./ssh/use-ssh-draft.ts";
import "./editor.css";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import type { DraftForm, DraftInspection } from "./editor-types.ts";
import { feedbackColor } from "./feedback-color.ts";

type ConnectionFieldsProps = { form: DraftForm; update: (patch: Partial<DraftForm>) => void; inspection: DraftInspection; ssh: SshDraft };

export function ConnectionFields({ form, update, inspection, ssh }: ConnectionFieldsProps) {
  const { t } = useTranslation();
  const { connection, probed, testConnection } = inspection;
  const state = probed?.status || "idle";
  const title = state === "pending" ? t("instances.connection.pending") : state === "error" ? t("instances.connection.failed") : state === "success" ? t("instances.connection.success") : t("instances.connection.idle");
  const note = probed?.status === "success" ? [probed.platform, t("instances.connection.candidates", { count: probed.candidates.length })].filter(Boolean).join(t("instances.connection.separator"))
    : form.local ? t("instances.connection.localHint") : ssh.command.trim() || ssh.blocked ? t("instances.connection.remoteHint") : t("instances.ssh.pendingHint");
  return <>
    <PrkSwitch id="target-local" label={t("instances.connection.local")} checked={form.local} onChange={(event) => update({ local: event.currentTarget.checked })} />
    {!form.local && <SshFields draft={ssh} />}
    <Card id="target-inspection" data-state={state} withBorder padding="sm">
      <Group justify="space-between" align="flex-start">
        <div className="management-inspection-copy"><Text size="sm" fw={600}>{title}</Text><Text size="xs" c="dimmed">{note}</Text></div>
        <Button id="inspect-target" variant="default" onClick={() => void testConnection()} loading={state === "pending"} disabled={!connection}>{t("instances.connection.test")}</Button>
      </Group>
      {probed && <Text id="target-inspection-feedback" size="sm" mt={8} c={feedbackColor(probed.status)} style={{ overflowWrap: "anywhere" }} data-state={state} role={state === "error" ? "alert" : "status"} data-code={probed.status === "error" ? probed.error.code || undefined : undefined} data-reason={probed.status === "error" ? probed.error.reason || undefined : undefined}  >{probed.status === "pending" ? t("instances.connection.testing") : probed.status === "success" ? t("instances.connection.reachable", { hostname: probed.hostname }) : probed.error.text}</Text>}
    </Card>
  </>;
}
