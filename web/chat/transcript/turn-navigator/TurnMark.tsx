import { memo, type KeyboardEvent } from "react";
import type { TurnRailItem } from "./turn-navigator-types.ts";

type TurnMarkProps = {
  readonly item: TurnRailItem;
  readonly index: number;
  readonly start: number;
  readonly active: boolean;
  readonly busy: boolean;
  readonly previewId: string | undefined;
  readonly onNavigate: (item: TurnRailItem) => void;
  readonly onHover: (turn: number | null) => void;
  readonly onFocusTurn: (turn: number | null) => void;
  readonly onKeyNavigate: (index: number, event: KeyboardEvent<HTMLButtonElement>) => void;
};

/** Single virtualized tick mark on the right-edge turn navigator rail. */
export const TurnMark = memo(function TurnMark({
  item, index, start, active, busy, previewId, onNavigate, onHover, onFocusTurn, onKeyNavigate,
}: TurnMarkProps) {
  const classes = ["pi-turn-nav-mark"];
  if (!item.loaded) classes.push("is-unloaded");
  if (active) classes.push("is-active");
  else if (previewId !== undefined) classes.push("is-preview");
  if (busy) classes.push("is-busy");
  const label = item.loaded ? `跳到第 ${item.turn} 轮` : `加载并跳到第 ${item.turn} 轮`;
  return (
    <button
      type="button"
      className={classes.join(" ")}
      data-turn={item.turn}
      data-entry-id={item.entryId ?? undefined}
      data-loaded={item.loaded ? "true" : "false"}
      data-active={active ? "true" : undefined}
      data-busy={busy ? "true" : undefined}
      aria-label={label}
      aria-current={active ? "true" : undefined}
      aria-busy={busy ? "true" : undefined}
      aria-describedby={previewId}
      /* Virtual list row positioning from @tanstack/react-virtual (allowed exception). */
      style={{ transform: `translateY(${start}px)` }}
      onPointerMove={() => onHover(item.turn)}
      onClick={() => onNavigate(item)}
      onFocus={() => onFocusTurn(item.turn)}
      onBlur={() => onFocusTurn(null)}
      onKeyDown={(event) => onKeyNavigate(index, event)}
    />
  );
});
