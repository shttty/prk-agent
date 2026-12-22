import { useEffect, useState } from "react";
import { Button, Group, Slider, Stack, Text, UnstyledButton } from "@mantine/core";
import { EventType, ReplayerEvents } from "@rrweb/types";
import type { Replayer } from "@rrweb/replay";
import { useTranslation } from "react-i18next";
import { activeLanguage } from "../../../i18n/language-preference.ts";

const seconds = (ms: number) => (ms / 1000).toFixed(3);

type ReplayPlayerProps = { player: Replayer; marks: number[] };
export function ReplayPlayer({ player, marks }: ReplayPlayerProps) {
  const { t } = useTranslation();
  const { startTime } = player.getMetaData();
  const [selected, setSelected] = useState<number>();
  const seek = (timestamp: number) => {
    player.pause(timestamp - startTime);
    setSelected(timestamp);
  };
  const diagnostics = player.events.flatMap(({ type, data, timestamp }) => {
    if (type !== EventType.Custom || data.tag !== "prk") return [];
    const payload = data.payload;
    if (!payload || typeof payload !== "object" || !("kind" in payload)) return [];
    const { kind, ...fields } = payload;
    const label = kind === "mark" ? t("replay.player.mark") : String(kind);
    const detail = Object.entries(fields).map(([key, value]) => `${key}: ${String(value)}`).join(" · ");
    return [{ timestamp, label, detail }];
  });
  return <Stack gap="xs">
    <PlaybackControls player={player} />
    {marks.length > 0 && <Group gap="xs">
      {marks.map((at, i) => <Button size="compact-xs" key={i} data-action="seek-mark" variant="light" onClick={() => seek(at)}>
        {t("replay.player.seekMark", { time: seconds(at - startTime) })}
      </Button>)}
    </Group>}
    {diagnostics.length > 0 && <Stack gap={4}>
      <Text size="xs" fw={600}>{t("replay.player.timeline")}</Text>
      <Stack gap={4} mah={200} style={{ overflowY: "auto" }}>
        {diagnostics.map(({ timestamp, label, detail }, i) => <UnstyledButton key={i} data-action="seek-event"
          fz="xs" fw={selected === timestamp ? 700 : 400} style={{ overflowWrap: "anywhere" }} onClick={() => seek(timestamp)}>
          <Text span size="xs" c="dimmed">+{seconds(timestamp - startTime)} · </Text>{label} {detail}
        </UnstyledButton>)}
      </Stack>
    </Stack>}
  </Stack>;
}

function PlaybackControls({ player }: { player: Replayer }) {
  const { t } = useTranslation();
  const { totalTime, startTime } = player.getMetaData();
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [drag, setDrag] = useState<number>();
  useEffect(() => {
    const start = () => setPlaying(true);
    const pause = () => { setPlaying(false); setPosition(player.getCurrentTime()); };
    const finish = () => { setPlaying(false); setPosition(totalTime); };
    player.on(ReplayerEvents.Start, start).on(ReplayerEvents.Pause, pause).on(ReplayerEvents.Finish, finish);
    return () => {
      player.off(ReplayerEvents.Start, start).off(ReplayerEvents.Pause, pause).off(ReplayerEvents.Finish, finish);
    };
  }, [player, totalTime]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setPosition(Math.min(totalTime, player.getCurrentTime())), 100);
    return () => window.clearInterval(timer);
  }, [player, playing, totalTime]);
  const time = drag ?? position;
  return <>
    <Group gap="xs">
      <Button size="compact-sm" data-action="toggle-replay" onClick={() => playing ? player.pause() : player.play(position >= totalTime ? 0 : position)}>
        {playing ? t("replay.player.pause") : t("replay.player.play")}
      </Button>
      <Text size="xs" ff="monospace">{new Date(startTime + time).toLocaleTimeString(activeLanguage)} · {seconds(time)} / {seconds(totalTime)}</Text>
    </Group>
    {totalTime > 0 && <Slider mx="xs" my="xs" thumbLabel={t("replay.player.position")} max={totalTime} label={seconds}
      value={time} onChange={setDrag} onChangeEnd={offset => { setDrag(undefined); player.pause(offset); }} />}
  </>;
}
