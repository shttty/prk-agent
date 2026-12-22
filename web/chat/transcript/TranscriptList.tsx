import { useContext, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { unstable_useThreadMessageIds, useAui, useAuiState } from "@assistant-ui/react";
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import { useScrollTelemetry } from "./use-scroll-telemetry.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { PresentationContext } from "./presentation-context.ts";
import { TranscriptRow } from "./TranscriptRow.tsx";
import { groupArrivals } from "./messages/peer/group-arrivals.ts";
import { HistoryPagination } from "./HistoryPagination.tsx";
import { AnswerAnchor } from "./AnswerAnchor.tsx";
import { estimateMessageHeight } from "./estimate-message-height.ts";
import { visiblePresentationAnchor } from "./presentation/visible-presentation-anchor.ts";
import { messageScrollOffset } from "./message-scroll-offset.ts";
import { projectedMessage } from "../conversation/messages/projected-message.ts";
import type { Ref } from "react";
import type { RevealOptions, TranscriptListHandle, ViewportRef } from "./scroll-types.ts";
import type { useHistoryPagination } from "./use-history-pagination.ts";
import type { TranscriptDisplay } from "./presentation-types.ts";
import type { Virtualizer } from "@tanstack/react-virtual";
import type { PresentationAnchor } from "../../workbench/session-storage/session-storage-types.ts";

type TranscriptListProps = { ref: Ref<TranscriptListHandle>; viewportRef: ViewportRef; history: ReturnType<typeof useHistoryPagination>; following: boolean; mayFollow: () => boolean };
type RowHeight = { width: number; height: number; display: TranscriptDisplay | undefined };
type ListVirtualizer = Virtualizer<HTMLDivElement, Element>;
type PrependState = { firstId: string | undefined; anchor: PresentationAnchor | null };

const PAGE_KEY = -1;
const SIZE = { width: 720, margin: 32, gap: 15.2 };


export function TranscriptList({ ref, viewportRef, history, following, mayFollow }: TranscriptListProps) {
  const display = useContext(PresentationContext)?.transcriptDisplay;
  const cells = useWorkbench((state) => state.session.snapshot?.kernelCells);
  const imageCounts = useMemo(() => new Map(cells?.filter(({ imageCount }) => imageCount > 0).map(({ toolCallId, imageCount }) => [toolCallId, imageCount])), [cells]);
  const messageIds = unstable_useThreadMessageIds();
  const aui = useAui();
  const { keys: ids, rows, batches, indices } = useMemo(() => groupArrivals(messageIds, aui.thread().getState().messages), [messageIds, aui]);
  const [prepend, setPrepend] = useState<PrependState | null>(null);
  const firstId = ids[0];
  const prepended = prepend && firstId !== prepend.firstId;
  // The cursor can update one commit before assistant-ui publishes the new ids.
  const pageRows = history.before || (prepend && !prepended) ? 1 : 0;
  const count = ids.length + pageRows;
  const tail = count - 1;
  const tailId = ids.at(-1);
  const running = useAuiState(({ thread }) => thread.messages.at(-1)?.status?.type === "running");
  const { scrollToFn, command } = useScrollTelemetry(viewportRef, following, running);
  const container = useRef<HTMLDivElement | null>(null);
  const pendingReveal = useRef<{ id: string; options?: RevealOptions } | null>(null);
  const aligningPrepend = useRef<PresentationAnchor | null>(null);
  const prependIndex = prepended ? rows.get(prepend.anchor?.key ?? "") ?? -1 : -1;
  const heights = useRef(new Map<string | number | undefined, RowHeight>());
  const [geometry, setGeometry] = useState(SIZE);
  const getItemKey = useCallback((index: number) => pageRows && index === 0 ? PAGE_KEY : ids[index - pageRows] ?? index, [ids, pageRows]);
  const virtualizer = useVirtualizer({
    count, getItemKey, getScrollElement: () => viewportRef.current,
    scrollToFn,
    estimateSize: (index) => {
      if (pageRows && index === 0) return 22;
      const measured = heights.current.get(getItemKey(index));
      if (measured?.width === geometry.width && measured.display === display) return measured.height;
      const position = indices[index - pageRows];
      if (batches.has(String(getItemKey(index)))) return 36;
      const row = position === undefined ? undefined : aui.thread().getState().messages[position];
      return estimateMessageHeight(row && projectedMessage(row), geometry.width, display, imageCounts);
    },
    // measure() clears TanStack's cache on geometry/display changes. Reuse only matching boxes for estimates.
    measureElement: (node, entry, instance) => {
      const box = entry?.borderBoxSize?.[0] ?? node.getBoundingClientRect();
      const height = "blockSize" in box ? box.blockSize : box.height;
      const width = Math.round("inlineSize" in box ? box.inlineSize : box.width);
      heights.current.set(getItemKey(instance.indexFromElement(node)), { width, height, display });
      return height;
    },
    scrollMargin: geometry.margin, gap: geometry.gap, overscan: 4,
    anchorTo: "end", scrollEndThreshold: 2,
    directDomUpdates: true, directDomUpdatesMode: "position",
    rangeExtractor: (range) => {
      // Mount the anchor's neighbours before moving the viewport, so measurements
      // from the new window can settle without a frame at the pager's old range.
      const startIndex = prependIndex < 0 ? range.startIndex : prependIndex + pageRows;
      const endIndex = Math.min(range.count - 1, startIndex + range.endIndex - range.startIndex);
      const indexes = defaultRangeExtractor({ ...range, startIndex, endIndex });
      if (following && tailId && indexes.at(-1) !== tail) indexes.push(tail);
      return indexes;
    },
    onChange: (instance) => {
      const viewport = viewportRef.current;
      const anchor = aligningPrepend.current;
      if (anchor) command("restore", () => alignPrepend(instance, viewport, anchor));
      else if (mayFollow()) command("follow", () => pinToEnd(instance, tail, viewport));
    },
  });
  const items = virtualizer.getVirtualItems();
  const setContainer = useCallback((node: HTMLDivElement | null) => {
    container.current = node;
    virtualizer.containerRef(node);
  }, [virtualizer]);

  useLayoutEffect(() => {
    // An overscanned preview remounts at its placeholder height before growing back.
    // Keep both changes anchored even while scrolling up. A visible answer can grow below the reader.
    virtualizer.shouldAdjustScrollPositionOnItemSizeChange = (item, _delta, instance) => {
      const offset = instance.scrollOffset ?? 0;
      return item.end <= offset || (item.start < offset && !instance.itemSizeCache.has(item.key));
    };
  }, [virtualizer]);
  useLayoutEffect(() => {
    const node = container.current;
    if (!node) return undefined;
    let observedWidth = -1;
    const resize = () => {
      const width = node.clientWidth;
      if (!width || width === observedWidth) return;
      observedWidth = width;
      // Virtual list: the virtualizer needs the container's scroll margin and row gap in px to place rows (allowed exception).
      const { paddingTop, rowGap } = getComputedStyle(node.parentElement ?? node);
      setGeometry({ width, margin: parseFloat(paddingTop), gap: parseFloat(rowGap) });
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const measureMounted = useCallback(() => {
    // A reset or an answer re-key needs every mounted size, even during user scrolling
    // when measureElement skips rows whose unchanged boxes won't trigger ResizeObserver.
    for (const row of container.current?.children ?? []) {
      virtualizer.resizeItem(virtualizer.indexFromElement(row), virtualizer.options.measureElement(row, undefined, virtualizer));
    }
  }, [virtualizer]);
  useLayoutEffect(() => {
    virtualizer.measure();
    measureMounted();
  }, [geometry.width, display, virtualizer, measureMounted]);

  const revealMounted = useCallback((id: string, options?: RevealOptions) => {
    const offset = messageScrollOffset(viewportRef.current, id, options, virtualizer.measureElement);
    if (offset === undefined) return false;
    if (offset === null) return true;
    command("reveal", () => virtualizer.scrollToOffset(offset, { behavior: options?.behavior ?? "instant" }));
    options?.onReveal?.();
    return true;
  }, [command, virtualizer, viewportRef]);
  useImperativeHandle(ref, () => ({
    pin: () => command("follow", () => pinToEnd(virtualizer, tail, viewportRef.current)),
    scrollTo(offset, anchor) {
      const row = anchor?.closest(".pi-transcript-item");
      if (row) {
        // Use the React adapter's commit-safe measureElement. It skips user scrolls
        // and can skip rows far from a smooth target. Take over with the disclosure.
        if (virtualizer.isScrolling) command("resize", () => virtualizer.scrollToOffset(offset, { behavior: "instant" }));
        else virtualizer.cancelScroll();
        virtualizer.measureElement(row);
      }
      // The old extent can clamp the target, and measuring a pinned row can adjust it again.
      command(row ? "resize" : "restore", () => virtualizer.scrollToOffset(offset, { behavior: "instant" }));
    },
    revealMessage(id, options) {
      pendingReveal.current = null;
      if (id === undefined) return false;
      const index = rows.get(id) ?? -1;
      if (index < 0) return false;
      if (!revealMounted(id, options)) {
        pendingReveal.current = { id, options };
        command("reveal", () => virtualizer.scrollToIndex(index + pageRows, { align: options?.offset === undefined ? "center" : "start", behavior: "instant" }));
      }
      return true;
    },
    cancelReveal() { pendingReveal.current = null; virtualizer.cancelScroll(); },
    beforePrepend() {
      const viewport = viewportRef.current;
      // At the pager (including its gap), TanStack sees the pager key rather
      // than the old first message. Retain the first visible message instead.
      const top = viewport && pageRows ? virtualizer.getVirtualItemForOffset(viewport.scrollTop)?.key : null;
      const rekeys = top === firstId && firstId && batches.has(firstId);
      setPrepend({ firstId, anchor: viewport && (top === PAGE_KEY || rekeys) ? visiblePresentationAnchor(viewport) : null });
    },
  }));
  useLayoutEffect(() => {
    if (!prepended) return;
    const { anchor } = prepend;
    if (!anchor) { setPrepend(null); return; }
    const viewport = viewportRef.current;
    aligningPrepend.current = anchor;
    command("restore", () => alignPrepend(virtualizer, viewport, anchor));
    // Keep the anchor through the ResizeObserver delivery for the newly mounted rows.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        command("restore", () => alignPrepend(virtualizer, viewport, anchor));
        aligningPrepend.current = null;
        setPrepend(null);
      });
    });
    return () => { cancelAnimationFrame(frame); aligningPrepend.current = null; };
  }, [command, prepended, prepend, viewportRef, virtualizer]);
  useLayoutEffect(() => {
    const reveal = pendingReveal.current;
    if (reveal && (!rows.has(reveal.id) || revealMounted(reveal.id, reveal.options))) pendingReveal.current = null;
    // A live row can replace the optimistic row without changing the item count.
    if (mayFollow()) command("follow", () => pinToEnd(virtualizer, tail, viewportRef.current));
  }, [command, items, rows, revealMounted, mayFollow, virtualizer, tail, viewportRef]);

  return <div className="pi-transcript-list" ref={setContainer} hidden={count === 0}>
    {items.map(({ index, key }) => <div key={key === PAGE_KEY ? "history-pagination" : `message:${key}`} className="pi-transcript-item" data-index={index} ref={virtualizer.measureElement}>
      {key === PAGE_KEY ? <HistoryPagination page={history.page} loadMore={history.loadMore} ready={history.ready} /> : <TranscriptRow id={String(key)} messages={batches.get(String(key))} />}
    </div>)}
    <AnswerAnchor viewportRef={viewportRef} following={following} tailId={tailId} tail={tail} running={running} measureMounted={measureMounted} />
  </div>;
}

function pinToEnd(virtualizer: ListVirtualizer, tail: number, viewport: HTMLElement | null) {
  if (!viewport || viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop <= 0.5) return;
  if (tail >= 0) virtualizer.scrollToIndex(tail, { align: "end", behavior: "instant" });
  else virtualizer.scrollToOffset(viewport.scrollHeight, { behavior: "instant" });
}

function alignPrepend(virtualizer: ListVirtualizer, viewport: HTMLElement | null, anchor: PresentationAnchor) {
  if (!viewport) return;
  const offset = messageScrollOffset(viewport, anchor.key, { offset: anchor.offset });
  if (offset != null && Math.abs(offset - viewport.scrollTop) > 0.5) virtualizer.scrollToOffset(offset, { behavior: "instant" });
}
