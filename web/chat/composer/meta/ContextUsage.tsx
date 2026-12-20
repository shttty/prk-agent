import { useBackToClose } from "../../../design-system/overlay/use-back-to-close.ts";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useEffect } from "react";
import { Popover } from "@mantine/core";
import { UnstyledButton } from "@mantine/core";
import { Text } from "@mantine/core";
import type { ChatActions } from "../../thread/chat-actions-types.ts";
import type { ContextUsageFacts, SessionStats } from "../../session-usage/session-usage-types.ts";
import { contextText } from "../../session-usage/context-text.ts";
import { UsageFacts } from "../../session-usage/UsageFacts.tsx";
/** SDK-reported context window usage; unknown stays unknown. `short` drops the word for a narrow row, `ringOnly` also the number. */
type ContextUsageProps = { usage: ContextUsageFacts | null | undefined; actions: ChatActions; sessionKey: string; short: boolean; ringOnly: boolean };

export function ContextUsage({ usage, actions, sessionKey, short, ringOnly }: ContextUsageProps) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(false);
  useBackToClose(opened, () => setOpened(false), true);
  const [stats, setStats] = useState<SessionStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!opened) return undefined;
    let live = true;
    setLoading(true);
    setFailed(false);
    void Promise.resolve(actions.nativeData("session")).then((data) => {
      if (!live) return;
      setStats(data || null);
      setFailed(!data);
      setLoading(false);
    });
    return () => { live = false; };
  }, [opened, actions, sessionKey]);
  const percent = typeof usage?.percent === "number" && Number.isFinite(usage.percent) ? Math.max(0, Math.min(100, usage.percent)) : null;
  const awaitingUsage = usage?.tokens === null;
  const tone = percent === null ? "unknown" : percent >= 85 ? "high" : percent >= 60 ? "mid" : "low";
  const radius = 6.5;
  const circumference = 2 * Math.PI * radius;
  return (
    <Popover id="context-usage" opened={opened} onChange={setOpened} position="top-end" width="min(20rem, calc(100vw - 1.5rem))" shadow="md" withinPortal>
      <Popover.Target>
        <UnstyledButton type="button" className="pi-context-usage" data-tone={tone} onClick={() => setOpened((value) => !value)} onKeyDown={(event) => { if (event.key === "Escape" && opened) { event.stopPropagation(); setOpened(false); } }} aria-label={awaitingUsage ? t("composer.usage.pendingLabel") : t("composer.usage.label", { usage: contextText(usage) })} aria-expanded={opened} aria-haspopup="dialog">
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <circle cx="8" cy="8" r={radius} className="pi-context-track" />
            {percent !== null ? <circle cx="8" cy="8" r={radius} className="pi-context-fill" strokeDasharray={`${(percent / 100) * circumference} ${circumference}`} transform="rotate(-90 8 8)" /> : null}
          </svg>
          {ringOnly ? null : <span>{awaitingUsage ? (short ? t("composer.usage.pendingShort") : t("composer.usage.pending")) : percent === null ? (short ? "—" : t("composer.usage.empty")) : short ? `${Math.round(percent)}%` : t("composer.usage.percent", { percent: Math.round(percent) })}</span>}
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown className="pi-usage-popover">
        <Text className="pi-usage-title">{t("composer.usage.title")}</Text>
        <UsageFacts stats={stats} contextUsage={usage} loading={loading} failed={failed} />
        <Text className="pi-usage-note">{t("composer.usage.details")}</Text>
      </Popover.Dropdown>
    </Popover>
  );
}
