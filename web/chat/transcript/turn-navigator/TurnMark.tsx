import { useTranslation } from "react-i18next";
import { memo, type KeyboardEvent } from "react";
import type { TurnRailItem } from "./turn-navigator-types.ts";

type TurnMarkProps = {
  readonly item: TurnRailItem;
  readonly index: number;
  readonly top: number;
  readonly height: number;
  readonly barWidth: number;
  readonly barHeight: number;
  readonly barOpacity: number;
  readonly active: boolean;
  readonly focal: boolean;
  readonly busy: boolean;
  readonly previewId: string | undefined;
  readonly onNavigate: (item: TurnRailItem) => void;
  readonly onFocusIndex: (index: number | null) => void;
  readonly onKeyNavigate: (index: number, event: KeyboardEvent<HTMLButtonElement>) => void;
  readonly isTouchClickSuppressed: () => boolean;
};

/** Single virtualized fisheye tick mark whose DOM hit box matches its visual slot identically. */
export const TurnMark = memo(function TurnMark({
  item, index, top, height, barWidth, barHeight, barOpacity, active, focal, busy, previewId,
  onNavigate, onFocusIndex, onKeyNavigate, isTouchClickSuppressed,
}: TurnMarkProps) {
  const { t } = useTranslation();
  const classes = ["pi-turn-nav-mark"];
  if (!item.loaded) classes.push("is-unloaded");
  if (active) classes.push("is-active");
  if (focal) classes.push("is-focal");
  if (busy) classes.push("is-busy");
  const label = item.loaded ? t("transcript.turn.jump", { turn: item.turn }) : t("transcript.turn.load", { turn: item.turn });
  return (
    <button
      type="button"
      className={classes.join(" ")}
      data-turn={item.turn}
      data-entry-id={item.entryId ?? undefined}
      data-loaded={item.loaded ? "true" : "false"}
      data-active={active ? "true" : undefined}
      data-focal={focal ? "true" : undefined}
      data-busy={busy ? "true" : undefined}
      aria-label={label}
      aria-current={active ? "true" : undefined}
      aria-busy={busy ? "true" : undefined}
      aria-describedby={previewId}
      /* Virtual list row positioning + real fisheye vertical hit slot (allowed exception). */
      style={{ transform: `translateY(${top}px)`, height: `${height}px` }}
      onClick={(event) => { if (event.detail === 0 || !isTouchClickSuppressed()) onNavigate(item); }}
      onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) onFocusIndex(index); }}
      onBlur={() => onFocusIndex(null)}
      onKeyDown={(event) => onKeyNavigate(index, event)}
    >
      {/* Dynamic fisheye arc bar profile driven by computeFisheyeLayout (allowed exception). */}
      <span
        className="pi-turn-nav-bar"
        aria-hidden="true"
        style={{ width: `${barWidth}px`, height: `${barHeight}px`, opacity: barOpacity }}
      />
    </button>
  );
});
