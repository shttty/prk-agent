import {
  BASE_PITCH_PX,
  FISHEYE_CUTOFF,
  FISHEYE_RADIUS,
  IDLE_BAR_HEIGHT_PX,
  IDLE_BAR_WIDTH_PX,
  PEAK_BAR_HEIGHT_PX,
  PEAK_BAR_WIDTH_PX,
  PEAK_PITCH_PX,
  RAIL_INSET_PX,
} from "./fisheye-constants.ts";

const EDGE_GAUSSIAN = Math.exp(-((FISHEYE_CUTOFF / FISHEYE_RADIUS) ** 2));
const EXTRA_PITCH_PX = PEAK_PITCH_PX - BASE_PITCH_PX;

export type FisheyeLayout = {
  readonly count: number;
  readonly active: boolean;
  readonly focal: number | null;
  readonly totalSize: number;
  readonly itemWeight: (index: number) => number;
  readonly itemTop: (index: number) => number;
  readonly itemHeight: (index: number) => number;
  readonly itemCenter: (index: number) => number;
  readonly focalCenter: () => number | undefined;
  readonly barWidth: (index: number) => number;
  readonly barHeight: (index: number) => number;
  readonly hitIndex: (trackY: number) => number;
  readonly visibleIndexes: (scrollTop: number, viewHeight: number, overscan: number, pinned?: number) => number[];
};

function fisheyeWeight(distance: number): number {
  const ad = Math.abs(distance);
  if (ad >= FISHEYE_CUTOFF) return 0;
  const g = Math.exp(-((ad / FISHEYE_RADIUS) ** 2));
  return Math.max(0, (g - EDGE_GAUSSIAN) / (1 - EDGE_GAUSSIAN));
}

/** O(1)-per-item fisheye geometry whose rendered vertical boxes match pointer hit-testing identically. */
export function computeFisheyeLayout(
  count: number,
  focal: number | null,
  insetPx = RAIL_INSET_PX,
): FisheyeLayout {
  const clampedFocal = focal === null || count <= 0 ? null : Math.max(0, Math.min(count - 1, focal));
  const active = clampedFocal !== null;
  const bandStart = active ? Math.max(0, Math.floor(clampedFocal) - FISHEYE_CUTOFF) : 0;
  const bandEnd = active ? Math.min(count - 1, Math.ceil(clampedFocal) + FISHEYE_CUTOFF) : -1;
  const bandLength = active ? Math.max(0, bandEnd - bandStart + 1) : 0;
  const weights = new Array<number>(bandLength);
  const prefixExtra = new Array<number>(bandLength + 1);
  prefixExtra[0] = 0;
  for (let offset = 0; offset < bandLength; offset++) {
    const w = active ? fisheyeWeight(bandStart + offset - clampedFocal) : 0;
    weights[offset] = w;
    prefixExtra[offset + 1] = (prefixExtra[offset] ?? 0) + EXTRA_PITCH_PX * w;
  }
  const totalExtra = prefixExtra[bandLength] ?? 0;
  const totalSize = insetPx * 2 + count * BASE_PITCH_PX + totalExtra;

  const itemWeight = (index: number): number => {
    if (!active || index < bandStart || index > bandEnd) return 0;
    return weights[index - bandStart] ?? 0;
  };

  const itemHeight = (index: number): number => BASE_PITCH_PX + EXTRA_PITCH_PX * itemWeight(index);

  const itemTop = (index: number): number => {
    const base = insetPx + index * BASE_PITCH_PX;
    if (!active || index <= bandStart) return base;
    if (index <= bandEnd) return base + (prefixExtra[index - bandStart] ?? 0);
    return base + totalExtra;
  };

  const itemCenter = (index: number): number => itemTop(index) + itemHeight(index) / 2;

  const focalCenter = (): number | undefined => {
    if (!active || count <= 0) return undefined;
    const lo = Math.floor(clampedFocal);
    const hi = Math.min(count - 1, lo + 1);
    const frac = clampedFocal - lo;
    return itemCenter(lo) * (1 - frac) + itemCenter(hi) * frac;
  };

  const barWidth = (index: number): number => IDLE_BAR_WIDTH_PX + (PEAK_BAR_WIDTH_PX - IDLE_BAR_WIDTH_PX) * itemWeight(index);
  const barHeight = (index: number): number => IDLE_BAR_HEIGHT_PX + (PEAK_BAR_HEIGHT_PX - IDLE_BAR_HEIGHT_PX) * itemWeight(index);

  const hitIndex = (trackY: number): number => {
    if (count <= 0) return 0;
    if (trackY <= insetPx) return 0;
    if (trackY >= totalSize - insetPx) return count - 1;
    if (!active) return Math.max(0, Math.min(count - 1, Math.floor((trackY - insetPx) / BASE_PITCH_PX)));
    const bandTop = itemTop(bandStart);
    if (trackY < bandTop) {
      return Math.max(0, Math.min(bandStart - 1, Math.floor((trackY - insetPx) / BASE_PITCH_PX)));
    }
    const bandBottom = itemTop(bandEnd) + itemHeight(bandEnd);
    if (trackY >= bandBottom) {
      const after = bandEnd + 1 + Math.floor((trackY - bandBottom) / BASE_PITCH_PX);
      return Math.max(bandEnd + 1, Math.min(count - 1, after));
    }
    for (let i = bandStart; i <= bandEnd; i++) {
      if (trackY < itemTop(i) + itemHeight(i)) return i;
    }
    return bandEnd;
  };

  const visibleIndexes = (scrollTop: number, viewHeight: number, overscan: number, pinned?: number): number[] => {
    if (count <= 0) return [];
    const span = viewHeight > 0 ? viewHeight : totalSize;
    const start = Math.max(0, hitIndex(scrollTop) - overscan);
    const end = Math.min(count - 1, hitIndex(scrollTop + span) + overscan);
    const list: number[] = [];
    for (let i = start; i <= end; i++) list.push(i);
    if (pinned !== undefined && pinned >= 0 && pinned < count) {
      const pinStart = Math.max(0, pinned - 1);
      const pinEnd = Math.min(count - 1, pinned + 1);
      for (let i = pinStart; i <= pinEnd; i++) {
        if (!list.includes(i)) list.push(i);
      }
      list.sort((a, b) => a - b);
    }
    return list;
  };

  return { count, active, focal: clampedFocal, totalSize, itemWeight, itemTop, itemHeight, itemCenter, focalCenter, barWidth, barHeight, hitIndex, visibleIndexes };
}
