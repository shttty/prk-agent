import "./turn-navigator.css";
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { defaultRangeExtractor, useVirtualizer, type Range } from "@tanstack/react-virtual";
import { prefersReducedMotion } from "../../../design-system/motion/prefers-reduced-motion.ts";
import { TurnMark } from "./TurnMark.tsx";
import type { TurnNavigatorProps } from "./turn-navigator-types.ts";
import { useTouchScrub } from "./use-touch-scrub.ts";
import { useTurnNavigation } from "./use-turn-navigation.ts";

const TURN_PITCH_PX = 12;
const RAIL_INSET_PX = 6;
const SCRUB_INSET_PX = RAIL_INSET_PX + TURN_PITCH_PX / 2;
const FADE_PX = 20;

/** Right-edge virtualized turn rail with desktop hover/keyboard navigation and touch press-and-slide scrubbing. */
export const TurnNavigator = memo(function TurnNavigator(props: TurnNavigatorProps) {
  const { items, activeTurn, busyTurn, navigate } = useTurnNavigation(props);
  const [hoverTurn, setHoverTurn] = useState<number | null>(null);
  const [focusTurn, setFocusTurn] = useState<number | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const pointerInsideRef = useRef(false);
  const lastFollowedRef = useRef<{ index: number; count: number; height: number } | null>(null);
  const previewId = useId();

  const { scrubbing, scrubIndex, scrubOffsetY, scrubEdge, isTouchClickSuppressed, handlers: touchHandlers } = useTouchScrub({
    items,
    navRef,
    viewportRef: props.viewportRef,
    insetPx: SCRUB_INSET_PX,
    sessionId: props.sessionId,
    streamId: props.streamId,
    setFollowing: props.setFollowing,
    onCommit: navigate,
  });

  const turnIndexes = useMemo(() => {
    const map = new Map<number, number>();
    for (const [index, item] of items.entries()) map.set(item.turn, index);
    return map;
  }, [items]);

  const activeIndex = activeTurn === null ? undefined : turnIndexes.get(activeTurn);
  const focusedIndex = focusTurn === null ? undefined : turnIndexes.get(focusTurn);
  const scrubTurn = scrubbing && scrubIndex !== null ? items[scrubIndex]?.turn ?? null : null;
  const shownTurn = scrubTurn ?? hoverTurn ?? focusTurn;
  const shownIndex = scrubbing && scrubIndex !== null ? scrubIndex : shownTurn === null ? undefined : turnIndexes.get(shownTurn);
  const pinnedIndex = scrubbing && scrubIndex !== null ? scrubIndex : focusedIndex;

  const rangeExtractor = useCallback((range: Range) => {
    const indexes = defaultRangeExtractor(range);
    if (pinnedIndex !== undefined && range.count > 0) {
      const start = Math.max(0, pinnedIndex - 1);
      const end = Math.min(range.count - 1, pinnedIndex + 1);
      for (let i = start; i <= end; i++) {
        if (!indexes.includes(i)) indexes.push(i);
      }
      indexes.sort((a, b) => a - b);
    }
    return indexes;
  }, [pinnedIndex]);

  const virtualizer = useVirtualizer({
    count: items.length,
    getItemKey: (index) => items[index]?.key ?? index,
    getScrollElement: () => scrollerRef.current,
    estimateSize: () => TURN_PITCH_PX,
    paddingStart: RAIL_INSET_PX,
    paddingEnd: RAIL_INSET_PX,
    scrollPaddingStart: FADE_PX,
    scrollPaddingEnd: FADE_PX,
    overscan: 4,
    rangeExtractor,
  });

  const viewHeight = virtualizer.scrollRect?.height ?? 0;
  const totalSize = virtualizer.getTotalSize();

  useEffect(() => {
    if (!scrubbing || scrubIndex === null || viewHeight <= 0) return;
    const maxScroll = Math.max(0, totalSize - viewHeight);
    if (maxScroll <= 0) return;
    const itemCenter = RAIL_INSET_PX + (scrubIndex + 0.5) * TURN_PITCH_PX;
    const desired = Math.max(0, Math.min(maxScroll, itemCenter - scrubOffsetY));
    virtualizer.scrollToOffset(desired, { behavior: "instant" });
  }, [scrubbing, scrubIndex, scrubOffsetY, totalSize, viewHeight, virtualizer]);

  useEffect(() => {
    if (viewHeight <= 0 || activeIndex === undefined || pointerInsideRef.current || focusTurn !== null || scrubbing) return;
    const prev = lastFollowedRef.current;
    if (prev?.index === activeIndex && prev.count === items.length && prev.height === viewHeight) return;
    lastFollowedRef.current = { index: activeIndex, count: items.length, height: viewHeight };
    const behavior = prev?.count === items.length && prev.height === viewHeight && !prefersReducedMotion() ? "smooth" : "instant";
    virtualizer.scrollToIndex(activeIndex, { align: "auto", behavior });
  }, [activeIndex, focusTurn, items.length, scrubbing, viewHeight, virtualizer]);

  useEffect(() => {
    setHoverTurn(null);
    setFocusTurn(null);
    lastFollowedRef.current = null;
  }, [props.sessionId, props.streamId]);

  const handleKeyNavigate = useCallback((index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape") {
      setHoverTurn(null);
      setFocusTurn(null);
      event.currentTarget.blur();
      return;
    }
    let next: number | null = null;
    if (event.key === "ArrowDown") next = Math.min(items.length - 1, index + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, index - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    if (next === null || next === index) return;
    event.preventDefault();
    const target = items[next];
    if (!target) return;
    virtualizer.scrollToIndex(next, { align: "auto", behavior: "instant" });
    setHoverTurn(null);
    setFocusTurn(target.turn);
    requestAnimationFrame(() => {
      scrollerRef.current?.querySelector<HTMLButtonElement>(`[data-turn="${target.turn}"]`)?.focus();
    });
  }, [items, virtualizer]);

  if (items.length < 2) return null;

  const virtualItems = virtualizer.getVirtualItems();
  const scrollTop = virtualizer.scrollOffset ?? 0;
  const previewItem = shownIndex === undefined ? undefined : items[shownIndex];
  const previewVirtual = shownIndex === undefined ? undefined : virtualItems.find((entry) => entry.index === shownIndex);
  const previewY = scrubbing
    ? scrubOffsetY
    : previewVirtual ? previewVirtual.start + previewVirtual.size / 2 - scrollTop : undefined;
  const scrollerClasses = ["pi-turn-nav-scroller"];
  if (scrollTop > 1) scrollerClasses.push("has-top-fade");
  if (viewHeight > 0 && scrollTop < totalSize - viewHeight - 1) scrollerClasses.push("has-bottom-fade");

  return (
    <nav
      ref={navRef}
      className={scrubbing ? "pi-turn-nav is-scrubbing" : "pi-turn-nav"}
      aria-label="对话轮次导航"
      data-turn-count={items.length}
      data-scrubbing={scrubbing ? "true" : undefined}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") pointerInsideRef.current = true; }}
      onPointerLeave={(event) => { if (event.pointerType === "mouse") { pointerInsideRef.current = false; setHoverTurn(null); } }}
      onContextMenu={(event) => { if (scrubbing || isTouchClickSuppressed()) event.preventDefault(); }}
      {...touchHandlers}
    >
      <div ref={scrollerRef} className={scrollerClasses.join(" ")}>
        {/* Virtual list: total track height from @tanstack/react-virtual (allowed exception). */}
        <div className="pi-turn-nav-track" style={{ height: `${totalSize}px` }}>
          {virtualItems.map((virtualItem) => {
            const item = items[virtualItem.index];
            if (!item) return null;
            return (
              <TurnMark
                key={virtualItem.key}
                item={item}
                index={virtualItem.index}
                start={virtualItem.start}
                active={item.turn === activeTurn}
                busy={item.turn === busyTurn}
                previewId={item.turn === shownTurn ? previewId : undefined}
                onNavigate={navigate}
                onHover={setHoverTurn}
                onFocusTurn={setFocusTurn}
                onKeyNavigate={handleKeyNavigate}
                isTouchClickSuppressed={isTouchClickSuppressed}
              />
            );
          })}
        </div>
      </div>
      {previewItem && previewY !== undefined && (
        <div
          id={previewId}
          role="tooltip"
          className="pi-turn-nav-preview"
          data-turn={previewItem.turn}
          data-loaded={previewItem.loaded ? "true" : "false"}
          data-edge={scrubbing ? scrubEdge : undefined}
          /* Virtual list row positioning: aligns preview card with the hovered/focused/scrubbed virtual item (allowed exception). */
          style={{ top: `${previewY}px` }}
        >
          <div className="pi-turn-nav-preview-head">
            <span className="pi-turn-nav-preview-index">#{previewItem.turn}</span>
            <span className="pi-turn-nav-preview-prompt">{previewItem.prompt || `第 ${previewItem.turn} 轮`}</span>
            {!previewItem.loaded && <span className="pi-turn-nav-preview-badge">未加载</span>}
          </div>
          {previewItem.response && <div className="pi-turn-nav-preview-response">{previewItem.response}</div>}
          {scrubbing && <div className="pi-turn-nav-preview-hint">松手跳转 · 左滑取消</div>}
        </div>
      )}
    </nav>
  );
});
