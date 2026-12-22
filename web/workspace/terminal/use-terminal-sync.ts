import { useEffect } from "react";
import { useEffectEvent } from "react";
import { useCallback } from "react";
import { useRef } from "react";
import { useState } from "react";
import type { PageApi } from "../../shell/page/page-types.ts";
import type { Engine } from "../editor-dock/engine/engine-types.ts";
import type { TerminalMetadata } from "./terminal-types.ts";
import { nextShellName } from "./next-shell-name.ts";

type TerminalSyncOptions = { engine: Engine | null; api: PageApi; sessionId: string; enabled: boolean; hidden: boolean; refreshKey: string; onShown?: () => void };

/** Keep the dock's shell tabs in line with the server's terminal list while the workspace is shown: every shell the
 * server has gets a tab (background tabs; the first one into an empty dock is shown). Drop stale restored tabs before
 * attaching, keeping the matching empty slot when the dock needs a new first shell (after a
 * Gateway restart every restored tab is gone, and the workspace must not come up without one). It reads the
 * list when the workspace opens and whenever `refreshKey` moves (a model tool made or touched a terminal), and retries
 * while the API is unreachable. `onShown` runs when a tab it opened became the shown one.
 * `metadata[name].generation` is the list entry's generation, which that tab subscribes with; a tab keeps the generation
 * it has while it exists, even if a later list lacks its shell (it then ends, it is never recreated).
 * `noteGeneration(name, generation)` records the generation a just-opened tab got from its first snapshot.
 * Returns `{ listed, metadata, noteGeneration }`. */
export function useTerminalSync({ engine, api, sessionId, enabled, hidden, refreshKey, onShown }: TerminalSyncOptions) {
  const [listed, setListed] = useState(false);
  const [metadata, setMetadata] = useState<Record<string, TerminalMetadata>>({});
  const reconciliation = useRef<{ engine: Engine; restored: string[] | null } | null>(null);
  const shown = useEffectEvent(() => onShown?.());
  const base = `/sessions/${encodeURIComponent(sessionId)}/terminals`;
  useEffect(() => {
    if (!engine) return undefined;
    // Only saved tabs can be stale; a user can open a new one while the first list is in flight.
    if (reconciliation.current?.engine !== engine) reconciliation.current = { engine, restored: engine.terminalNames() };
    if (!enabled || hidden) return undefined;
    let live = true;
    let timer = 0;
    const load = () => api.get<{ terminals?: (TerminalMetadata & { name: string })[] }>(base).then((result) => {
      if (!live) return;
      const terminals: (TerminalMetadata & { name: string })[] = result?.terminals || [];
      const names = terminals.map((item) => item.name);
      const restored = reconciliation.current?.restored;
      if (reconciliation.current) reconciliation.current.restored = null;
      // Before listed, restored tabs have no PTY. Reuse the empty first slot instead of removing
      // and recreating the same panel ID in one commit, which puts the replacement below the viewport.
      const first = !names.length && restored?.length === engine.count() ? nextShellName(names) : null;
      for (const name of restored ?? []) if (name !== first && !names.includes(name)) engine.closeTerminal(name);
      const tabs = engine.terminalNames();
      setMetadata((previous) => {
        const next: Record<string, TerminalMetadata> = Object.fromEntries(terminals.map((item) => [item.name, item]));
        for (const tab of tabs) if (!next[tab] && previous[tab]?.generation) next[tab] = { name: tab, generation: previous[tab].generation };
        return next;
      });
      setListed(true);
      let activated = false;
      for (const name of names) activated = engine.openTerminal(name, false) || activated;
      if (engine.count() === 0) activated = engine.openTerminal(nextShellName(names), true) || activated;
      if (activated) shown();
    }, () => { if (live) timer = window.setTimeout(() => void load(), 1500); });
    void load();
    return () => { live = false; window.clearTimeout(timer); };
  }, [engine, api, base, enabled, hidden, refreshKey]);
  const noteGeneration = useCallback((name: string, generation: string, cleanup?: string) => setMetadata((current) => (current[name]?.generation === generation && current[name]?.cleanup === (cleanup ?? current[name]?.cleanup) ? current : { ...current, [name]: { ...current[name], name, generation, ...(cleanup ? { cleanup } : {}) } })), []);
  return { listed, metadata, noteGeneration };
}
