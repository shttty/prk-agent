import { useTranslation } from "react-i18next";
import "./turn-navigator.css";
import { memo, useId, useRef } from "react";
import { useMediaQuery } from "@mantine/hooks";
import {
  IDLE_ACTIVE_BAR_HEIGHT_PX,
  IDLE_ACTIVE_BAR_WIDTH_PX,
  IDLE_BAR_HEIGHT_PX,
  IDLE_BAR_WIDTH_PX,
  IDLE_MAJOR_BAR_WIDTH_PX,
  SCRUB_INSET_PX,
} from "./fisheye-constants.ts";
import { TurnMark } from "./TurnMark.tsx";
import type { TurnNavigatorProps } from "./turn-navigator-types.ts";
import { useFisheyeRail } from "./use-fisheye-rail.ts";
import { useTouchScrub } from "./use-touch-scrub.ts";
import { useTurnNavigation } from "./use-turn-navigation.ts";
import { TranscriptSearch } from "../TranscriptSearch.tsx";
import type { TranscriptSearchModel } from "../use-transcript-search.ts";

const OVERSCAN = 6;
const PILL_EDGE_PAD_PX = 18;

/** Right-edge virtualized turn rail with unified soft-fisheye arc, compact single-line pill, and touch scrubbing. */
export const TurnNavigator = memo(function TurnNavigator(props: TurnNavigatorProps & { search?: TranscriptSearchModel }) {
  const { t } = useTranslation();
  const { items, activeTurn, busyTurn, navigate } = useTurnNavigation(props);
  const navRef = useRef<HTMLElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const previewId = useId();
  const canHover = useMediaQuery("(hover: hover)");

  const { scrubbing, scrubIndex, scrubRatio, scrubOffsetY, isTouchClickSuppressed, handlers: touchHandlers } = useTouchScrub({
    items,
    navRef,
    viewportRef: props.viewportRef,
    insetPx: SCRUB_INSET_PX,
    sessionId: props.sessionId,
    streamId: props.streamId,
    setFollowing: props.setFollowing,
    onCommit: navigate,
  });

  const {
    layout, engaged, shownIndex, scrollOffset, viewHeight,
    setFocusIndex, handleMouseMove, handleMouseLeave, handleScroll, handleKeyNavigate,
  } = useFisheyeRail({
    items,
    activeTurn,
    scrollerRef,
    sessionId: props.sessionId,
    streamId: props.streamId,
    scrubbing,
    scrubIndex,
    scrubRatio,
    scrubOffsetY,
  });

  const search = props.search && <TranscriptSearch model={props.search} turns={items} navigate={navigate} />;
  if (items.length < 2) return search ?? null;

  const effectiveHeight = viewHeight > 0 ? viewHeight : layout.totalSize;
  const visible = layout.visibleIndexes(scrollOffset, effectiveHeight, OVERSCAN, shownIndex ?? undefined);
  const previewItem = shownIndex === null ? undefined : items[shownIndex];
  const rawPillY = scrubbing ? layout.focalCenter() : shownIndex === null ? undefined : layout.itemCenter(shownIndex);
  const pillY = rawPillY === undefined
    ? undefined
    : Math.max(PILL_EDGE_PAD_PX, Math.min(Math.max(PILL_EDGE_PAD_PX, effectiveHeight - PILL_EDGE_PAD_PX), rawPillY - scrollOffset));

  const navClasses = ["pi-turn-nav"];
  if (engaged) navClasses.push("is-engaged");
  if (scrubbing) navClasses.push("is-scrubbing");
  const scrollerClasses = ["pi-turn-nav-scroller"];
  if (scrollOffset > 1) scrollerClasses.push("has-top-fade");
  if (viewHeight > 0 && scrollOffset < layout.totalSize - viewHeight - 1) scrollerClasses.push("has-bottom-fade");

  return (
    <>{search}
    <nav
      ref={navRef}
      className={navClasses.join(" ")}
      aria-label={t("transcript.navigator.label")}
      data-turn-count={items.length}
      data-engaged={engaged ? "true" : undefined}
      data-scrubbing={scrubbing ? "true" : undefined}
      onPointerDown={(event) => {
        if (event.pointerType === "mouse" || !event.isPrimary) return;
        handleMouseLeave();
        setFocusIndex(null);
        touchHandlers.onPointerDown(event);
      }}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") touchHandlers.onPointerMove(event);
        else if (canHover && !scrubbing && !isTouchClickSuppressed()) handleMouseMove(event);
      }}
      onPointerUp={touchHandlers.onPointerUp}
      onPointerCancel={touchHandlers.onPointerCancel}
      onLostPointerCapture={(event) => {
        // Taking capture from a tick also bubbles its loss through the rail.
        if (event.target === event.currentTarget) touchHandlers.onPointerCancel(event);
      }}
      onPointerLeave={(event) => { if (event.pointerType === "mouse") handleMouseLeave(); }}
      onContextMenu={(event) => { if (scrubbing || isTouchClickSuppressed()) event.preventDefault(); }}
    >
      <div className="pi-turn-nav-veil" aria-hidden="true" />
      <div ref={scrollerRef} className={scrollerClasses.join(" ")} onScroll={handleScroll}>
        {/* Virtual list: total fisheye track height from computeFisheyeLayout (allowed exception). */}
        <div className="pi-turn-nav-track" style={{ height: `${layout.totalSize}px` }}>
          {visible.map((index) => {
            const item = items[index];
            if (!item) return null;
            const isActive = item.turn === activeTurn;
            const isFocal = index === shownIndex;
            const isBusy = item.turn === busyTurn;
            const w = layout.itemWeight(index);
            const barWidth = engaged
              ? layout.barWidth(index)
              : isActive || isBusy ? IDLE_ACTIVE_BAR_WIDTH_PX : item.turn % 5 === 0 ? IDLE_MAJOR_BAR_WIDTH_PX : IDLE_BAR_WIDTH_PX;
            const barHeight = engaged
              ? layout.barHeight(index)
              : isActive || isBusy ? IDLE_ACTIVE_BAR_HEIGHT_PX : IDLE_BAR_HEIGHT_PX;
            const barOpacity = engaged
              ? (isFocal ? 1 : Math.max(isActive ? 0.62 : 0, (item.loaded ? 0.2 : 0.14) + 0.44 * w))
              : (isActive || isBusy ? 0.92 : (item.turn % 5 === 0 ? 0.3 : 0.22) * (item.loaded ? 1 : 0.72));
            return (
              <TurnMark
                key={item.key}
                item={item}
                index={index}
                top={layout.itemTop(index)}
                height={layout.itemHeight(index)}
                barWidth={barWidth}
                barHeight={barHeight}
                barOpacity={barOpacity}
                active={isActive}
                focal={isFocal}
                busy={isBusy}
                previewId={isFocal ? previewId : undefined}
                onNavigate={navigate}
                onFocusIndex={setFocusIndex}
                onKeyNavigate={handleKeyNavigate}
                isTouchClickSuppressed={isTouchClickSuppressed}
              />
            );
          })}
        </div>
      </div>
      {previewItem && pillY !== undefined && (
        <div
          id={previewId}
          role="tooltip"
          className={previewItem.prompt ? "pi-turn-nav-preview" : "pi-turn-nav-preview is-solo"}
          data-turn={previewItem.turn}
          data-loaded={previewItem.loaded ? "true" : "false"}
          /* Virtual list row positioning: aligns single-line pill with the focal tick (allowed exception). */
          style={{ top: `${pillY}px` }}
        >
          <span className={previewItem.prompt ? "pi-turn-nav-preview-index" : "pi-turn-nav-preview-index is-solo"}>
            #{previewItem.turn}
          </span>
          {previewItem.prompt && <span className="pi-turn-nav-preview-prompt">{previewItem.prompt}</span>}
        </div>
      )}
    </nav>
    </>
  );
});
