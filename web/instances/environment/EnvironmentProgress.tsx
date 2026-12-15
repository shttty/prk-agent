import { useTranslation } from "react-i18next";
import { Button, Group, Loader, Progress, Stack, Text } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { formatBytes } from "../../monitor/readings/format-bytes.ts";
import type { EnvironmentFailure, TargetEnvironment } from "./environment-types.ts";

const TITLES = { idle: "instances.environment.idle", checking: "instances.environment.checking", transferring: "instances.environment.transferring", ready: "instances.environment.ready", failed: "instances.environment.failed" } as const;

type EnvironmentProgressProps = { environment: TargetEnvironment | null; failure?: EnvironmentFailure | null; onDeploy?: () => void; deploying?: boolean; linked?: boolean };

/** One instance's remote environment as the Gateway reports it (`TargetEnvironmentSnapshot`): checking shows no bar (its
 * 0/0 is not progress); transferring shows the Gateway's real transferred/total bytes, percent and ACK rate. `failure`
 * is this page's own reason to stop waiting (link lost, Gateway restarted, a create whose deployment failed); it wins over the snapshot.
 * `onDeploy` starts or retries the deploy (the one explicit operation); it waits for `linked` (the Gateway event stream
 * is open), since progress could not be observed otherwise. */
export function EnvironmentProgress({ environment, failure, onDeploy, deploying, linked }: EnvironmentProgressProps) {
  const { t } = useTranslation();
  // After a task the Gateway returns to idle within milliseconds; on the same stream its outcome (`settled`) is the state.
  const shown = environment?.status === "idle" && environment.settled ? environment.settled : environment;
  const status = failure ? "failed" : shown?.status ?? "idle";
  const error = failure ?? shown?.error;
  const reason = typeof error?.details?.reason === "string" ? error.details.reason : undefined;
  const canDeploy = onDeploy && (status === "failed" || status === "idle");
  return <Stack gap={6} className="environment-progress" data-environment-status={status} data-failure={failure?.kind} data-target={environment?.target} data-stream={environment?.streamId}
    data-revision={environment?.revision} data-transferred={shown?.transferredBytes} data-total={shown?.totalBytes} data-percent={shown?.percent} data-rate={shown?.bytesPerSecond}>
    <Group gap="xs" wrap="nowrap">
      {status === "checking" || (status === "transferring" && !environment?.totalBytes) ? <Loader size="xs" /> : null}
      <Text size="sm" fw={500}>{t(TITLES[status])}</Text>
    </Group>
    {/* Real compressed bytes only; a zero-byte transfer (everything cached) has no progress to draw. */}
    {status === "transferring" && environment && environment.totalBytes > 0 ? <>
      <Progress value={environment.percent} size="md" aria-label={t(TITLES.transferring)} />
      <Text size="xs" c="dimmed">
        {t("instances.environment.transfer", { transferred: formatBytes(environment.transferredBytes), total: formatBytes(environment.totalBytes), percent: Math.floor(environment.percent), rate: formatBytes(environment.bytesPerSecond) })}
      </Text>
    </> : null}
    {status === "failed" && error ? <InlineAlert size="sm" data-code={error.code || undefined} data-reason={reason}>
      {error.message}{error.code ? <Text component="span" size="xs" ml={6}><code>{[error.code, reason].filter(Boolean).join(t("instances.environment.errorSeparator"))}</code></Text> : null}
    </InlineAlert> : null}
    {canDeploy ? <Group justify="flex-end"><Button data-action="retry-environment" size="compact-sm" variant="default" loading={deploying} disabled={!linked} onClick={onDeploy}>{status === "failed" ? t("instances.environment.retry") : t("instances.environment.deploy")}</Button></Group> : null}
  </Stack>;
}
