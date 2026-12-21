import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Group, NativeSelect, Stack, Text, TextInput } from "@mantine/core";
import type { Replayer } from "@rrweb/replay";
import { useTranslation } from "react-i18next";
import type { UiReplayChain } from "../../../src/gateway/wire/web-types.ts";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import { activeLanguage } from "../../i18n/language-preference.ts";
import { reloadOnUnauthorized } from "../../workbench/store/requests/reload-on-unauthorized.ts";
import { loadReplay } from "./replay/load-replay.ts";
import { ReplayPlayer } from "./replay/ReplayPlayer.tsx";

export function ReplayBrowser({ apiRoot }: { apiRoot: string }) {
  const { t } = useTranslation();
  const url = `${apiRoot}/ui/replays`;
  const [query, setQuery] = useState(() => new URLSearchParams());
  const [chains, setChains] = useState<UiReplayChain[]>();
  const [chain, setChain] = useState<UiReplayChain>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void fetch(`${url}?${query}`, { signal }).then(async response => {
      if (response.status === 401) reloadOnUnauthorized();
      if (!response.ok) throw new Error(String(response.status));
      const { chains } = await response.json() as { chains: UiReplayChain[] };
      if (!Array.isArray(chains)) throw new Error("Invalid replay index");
      if (!signal.aborted) setChains(chains);
    }).catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [url, query]);
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const key of ["from", "to"]) {
      const value = String(form.get(key) || "");
      if (value) params.set(key, String(Date.parse(value)));
    }
    const page = String(form.get("pageId") || "").trim();
    if (page) params.set("pageId", page);
    if (form.has("marked")) params.set("marked", "1");
    setFailed(false);
    setChain(undefined);
    setChains(undefined);
    setQuery(params);
  }
  return <Stack gap="xs" id="replay-browser" miw={0}>
    <Text size="sm" fw={600}>{t("replay.search.heading")}</Text>
    <form onSubmit={search}>
      <Stack gap="xs">
        <Group gap="xs">
          <TextInput flex="1 1 210px" miw={0} size="xs" name="from" label={t("replay.search.from")} type="datetime-local" step={1} />
          <TextInput flex="1 1 210px" miw={0} size="xs" name="to" label={t("replay.search.to")} type="datetime-local" step={1} />
        </Group>
        <TextInput size="xs" name="pageId" label={t("replay.search.page")} spellCheck={false} />
        <Group justify="space-between" gap="xs">
          <PrkSwitch name="marked" label={t("replay.search.marked")} />
          <Button type="submit" size="xs" variant="light" data-action="search-replays">{t("replay.search.submit")}</Button>
        </Group>
      </Stack>
    </form>
    {failed ? <InlineAlert role="alert">{t("replay.search.failed")}</InlineAlert>
      : !chains ? <Text size="xs">{t("replay.search.loading")}</Text>
      : !chains.length ? <Text size="xs" c="dimmed">{t("replay.search.empty")}</Text>
      : <NativeSelect size="xs" id="replay-chain" value={chain?.chainId ?? ""} aria-label={t("replay.search.pick")}
        onChange={event => setChain(chains.find(item => item.chainId === event.currentTarget.value))}>
        <option value="">{t("replay.search.pick")}</option>
        {chains.map(item => <option key={item.chainId} value={item.chainId}>
          {new Date(item.start).toLocaleString(activeLanguage)} – {new Date(item.end).toLocaleTimeString(activeLanguage)} · {item.pageId.slice(0, 8)} {item.marks.length ? "★" : ""}
        </option>)}
      </NativeSelect>}
    {chain && <SelectedReplay key={chain.chainId} url={url} chain={chain} />}
  </Stack>;
}

function SelectedReplay({ url, chain }: { url: string; chain: UiReplayChain }) {
  const { t } = useTranslation();
  const frame = useRef<HTMLIFrameElement>(null);
  const [player, setPlayer] = useState<Replayer>();
  const [failure, setFailure] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let instance: Replayer | undefined;
    void loadReplay(url, chain, signal).then(async events => {
      if (signal.aborted) return;
      const { mountReplay } = await import("./replay/mount-replay.ts");
      if (signal.aborted || !frame.current) return;
      instance = mountReplay(frame.current, events);
      setPlayer(instance);
    }, (error: unknown) => {
      if (!signal.aborted) setFailure(error instanceof Error ? error.message : t("replay.load.unavailable"));
    }).catch(() => { if (!signal.aborted) setFailure(t("replay.load.unavailable")); });
    return () => { controller.abort(); instance?.destroy(); };
  }, [chain, url, t]);
  return <>
    <Text size="xs" c="dimmed" className="pi-settings-copyable" style={{ overflowWrap: "anywhere" }}>{chain.pageId} · {chain.version}</Text>
    {failure ? <InlineAlert role="alert">{failure}</InlineAlert> : !player && <Text size="xs">{t("replay.load.loading")}</Text>}
    <iframe ref={frame} title={t("replay.player.frame")} sandbox="allow-same-origin" hidden={!player} inert
      style={{ width: "100%", height: "min(45dvh, 520px)", border: 0 }} />
    {player && <ReplayPlayer player={player} marks={chain.marks} />}
  </>;
}
