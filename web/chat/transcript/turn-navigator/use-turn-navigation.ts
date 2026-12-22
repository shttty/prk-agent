import { useTranslation } from "react-i18next";
import { useWorkbenchStore } from "../../../workbench/subscription/use-workbench-store.ts";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAui, type ThreadMessage } from "@assistant-ui/react";
import { prefersReducedMotion } from "../../../design-system/motion/prefers-reduced-motion.ts";
import { transcriptSnapshot } from "../../../workbench/subscription/transcript-snapshot.ts";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import { projectedMessage } from "../../conversation/messages/projected-message.ts";
import { buildTurnRailItems } from "./build-turn-rail-items.ts";
import { findActiveTurn } from "./find-active-turn.ts";
import type { TurnNavigatorProps, TurnRailItem } from "./turn-navigator-types.ts";

const SCROLL_KEYS = new Set(["PageUp", "PageDown", "ArrowUp", "ArrowDown", "Home", "End", " "]);
const LANDING_OFFSET_PX = 16;
const SMOOTH_SETTLE_MS = 650;

type PendingJump = {
  token: number;
  turn: number | null;
  entryId: string | null;
  messageId: string | undefined;
  phase: "loading" | "landing";
  dispatched: boolean;
  revealed: boolean;
  settleTimer: ReturnType<typeof setTimeout> | null;
};

/** Manage rail items, active-turn tracking, smooth/backfilled turn jumps, and immediate cancel on user scroll. */
export function useTurnNavigation({
  actions, viewportRef, listRef, revealMessage, setFollowing, scrollReady, sessionId, streamId, messageCount, historyRevision, turnJumpRef, source, clearSource,
}: TurnNavigatorProps) {
  const { t } = useTranslation();
  const aui = useAui();
  const store = useWorkbenchStore();
  const snapshotMessages = useWorkbench((state) => transcriptSnapshot(state)?.messages);
  const messageEntryIds = useWorkbench((state) => transcriptSnapshot(state)?.messageEntryIds);
  const historyBefore = useWorkbench((state) => transcriptSnapshot(state)?.historyBefore);
  const turnOutline = useWorkbench((state) => state.session.turnOutline ?? state.session.cachedDisplay?.turnOutline ?? null);
  const items = useMemo(
    () => buildTurnRailItems({ messages: snapshotMessages, messageEntryIds, historyBefore, turnOutline }),
    [snapshotMessages, messageEntryIds, historyBefore, turnOutline],
  );
  const [activeTurn, setActiveTurn] = useState<number | null>(null);
  const [busyTurn, setBusyTurn] = useState<number | null>(null);
  const [landTick, setLandTick] = useState(0);
  const jumpTokenRef = useRef(0);
  const jumpRef = useRef<PendingJump | null>(null);

  const cancelJump = useCallback((arrestSmooth = false) => {
    const current = jumpRef.current;
    if (current?.settleTimer !== null && current?.settleTimer !== undefined) clearTimeout(current.settleTimer);
    jumpRef.current = null;
    turnJumpRef.current.active = false;
    setBusyTurn(null);
    listRef.current?.cancelReveal();
    if (arrestSmooth && viewportRef.current) {
      const top = viewportRef.current.scrollTop;
      viewportRef.current.scrollTo({ top, behavior: "instant" });
      store.getSnapshot().recordingEvents?.record({ kind: "write", source: "reveal", target: top });
    }
  }, [listRef, turnJumpRef, viewportRef, store]);

  useEffect(() => {
    const guard = turnJumpRef.current;
    guard.cancel = () => cancelJump(true);
    return () => { guard.cancel = () => {}; guard.active = false; };
  }, [cancelJump, turnJumpRef]);

  // A warm stream can arrive during transcript restoration, which shares the list reveal.
  useEffect(() => { if (jumpRef.current) cancelJump(false); }, [sessionId, streamId, cancelJump]);

  const scheduleSettle = useCallback((token: number) => {
    const current = jumpRef.current;
    if (!current || current.token !== token) return;
    current.revealed = true;
    if (current.settleTimer !== null) clearTimeout(current.settleTimer);
    current.settleTimer = setTimeout(() => {
      if (jumpRef.current?.token !== token) return;
      jumpRef.current = null;
      turnJumpRef.current.active = false;
    }, prefersReducedMotion() ? 50 : SMOOTH_SETTLE_MS);
  }, [turnJumpRef]);

  const dispatchLand = useCallback((jump: PendingJump, messageId: string) => {
    const behavior = prefersReducedMotion() ? "instant" : "smooth";
    const ok = revealMessage(messageId, { offset: LANDING_OFFSET_PX, behavior, onReveal: () => scheduleSettle(jump.token) });
    if (!ok) return;
    jump.dispatched = true;
    setActiveTurn(jump.turn);
    setBusyTurn(null);
  }, [revealMessage, scheduleSettle]);

  const navigate = useCallback((item: Pick<TurnRailItem, "entryId" | "messageId"> & { turn: number | null }) => {
    cancelJump(false);
    setFollowing(false);
    const token = ++jumpTokenRef.current;
    const loadedId = resolveMessageId(aui.thread().getState().messages, item.entryId, item.messageId);
    if (loadedId !== undefined) {
      const jump: PendingJump = { token, turn: item.turn, entryId: item.entryId, messageId: loadedId, phase: "landing", dispatched: false, revealed: false, settleTimer: null };
      jumpRef.current = jump;
      turnJumpRef.current.active = true;
      dispatchLand(jump, loadedId);
      return;
    }
    if (!item.entryId) return;
    const jump: PendingJump = { token, turn: item.turn, entryId: item.entryId, messageId: undefined, phase: "loading", dispatched: false, revealed: false, settleTimer: null };
    jumpRef.current = jump;
    turnJumpRef.current.active = true;
    setBusyTurn(item.turn);
    void actions.loadHistoryThrough(item.entryId, () => jumpRef.current?.token !== token, item.turn === null).then((ok) => {
      if (jumpRef.current?.token !== token) return;
      if (!ok) { cancelJump(false); if (item.turn === null) actions.setNotice(t("transcript.navigation.notFound"), "warning"); return; }
      jump.phase = "landing";
      setBusyTurn(null);
      setLandTick((tick) => tick + 1);
    });
  }, [actions, aui, cancelJump, dispatchLand, setFollowing, turnJumpRef, t]);

  useEffect(() => {
    if (!source || !scrollReady) return;
    clearSource(undefined);
    if (sessionId === source.sessionId) navigate({ turn: null, entryId: source.entryId });
  }, [source, scrollReady, sessionId, navigate, clearSource]);

  useLayoutEffect(() => {
    const jump = jumpRef.current;
    if (!jump || jump.phase !== "landing" || jump.dispatched) return;
    const messageId = resolveMessageId(aui.thread().getState().messages, jump.entryId, jump.messageId);
    if (messageId !== undefined) dispatchLand(jump, messageId);
  }, [aui, dispatchLand, historyRevision, landTick, messageCount]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return undefined;
    let frame: number | null = null;
    const sample = () => {
      frame = null;
      if (!scrollReady) return;
      setActiveTurn(findActiveTurn(viewport, aui.thread().getState().messages, items));
    };
    const schedule = () => { if (frame === null) frame = requestAnimationFrame(sample); };
    const onUserInterrupt = () => {
      const current = jumpRef.current;
      if (current) cancelJump(current.phase === "landing");
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target === viewport && event.offsetX >= viewport.clientWidth) onUserInterrupt();
    };
    const onScrollEnd = () => {
      const current = jumpRef.current;
      if (current?.phase === "landing" && current.revealed) cancelJump(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (!jumpRef.current || !SCROLL_KEYS.has(event.key)) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".pi-turn-nav, input, textarea, [contenteditable]")) return;
      onUserInterrupt();
    };
    sample();
    viewport.addEventListener("scroll", schedule, { passive: true });
    viewport.addEventListener("wheel", onUserInterrupt, { passive: true });
    viewport.addEventListener("touchmove", onUserInterrupt, { passive: true });
    viewport.addEventListener("pointerdown", onPointerDown, { passive: true });
    viewport.addEventListener("scrollend", onScrollEnd, { passive: true });
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      viewport.removeEventListener("scroll", schedule);
      viewport.removeEventListener("wheel", onUserInterrupt);
      viewport.removeEventListener("touchmove", onUserInterrupt);
      viewport.removeEventListener("pointerdown", onPointerDown);
      viewport.removeEventListener("scrollend", onScrollEnd);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [aui, cancelJump, historyRevision, items, messageCount, scrollReady, viewportRef]);

  return { items, activeTurn, busyTurn, navigate };
}

function resolveMessageId(
  messages: readonly ThreadMessage[],
  entryId: string | null,
  fallbackId: string | undefined,
): string | undefined {
  if (entryId) {
    for (const row of messages) {
      const message = projectedMessage(row);
      if (message.metadata.custom.entryId === entryId || message.content.some((part) => part.type === "text" && part.entryId === entryId)) return row.id;
    }
  }
  if (fallbackId && messages.some((row) => row.id === fallbackId)) return fallbackId;
  return undefined;
}
