import type { DelegationLevel } from "../../../src/gateway/wire/web-types.ts";
import type { FocusEvent, PointerEvent } from "react";
import { useState } from "react";
import { Popover } from "@mantine/core";
import { DELEGATION_COPY, DELEGATION_LEVELS, DELEGATION_UNSET } from "./delegation-constants.ts";
import "./delegation.css";

type DelegationHintProps = { level: DelegationLevel | ""; id?: string };

/**
 * One muted line saying what the selected level does. Mouse hover, keyboard focus or a tap opens all three levels
 * side by side; a second tap, a tap elsewhere or Escape closes it.
 */
export function DelegationHint({ level, id }: DelegationHintProps) {
  const [opened, setOpened] = useState(false);
  const copy = level ? DELEGATION_COPY[level] : DELEGATION_UNSET;
  const hover = (open: boolean) => (event: PointerEvent<HTMLElement>) => { if (event.pointerType === "mouse") setOpened(open); };
  return <Popover opened={opened} onDismiss={() => setOpened(false)} position="bottom-start" width={340} shadow="md" withinPortal withRoles={false} closeOnEscape={false}>
    <Popover.Target>
      <span id={id} className="delegation-hint" tabIndex={0} role="button" aria-expanded={opened} data-delegation-hint={level || "unset"}
        onPointerEnter={hover(true)} onPointerLeave={hover(false)}
        onPointerDown={(event) => { if (event.pointerType !== "mouse") setOpened((value) => !value); }}
        onFocus={(event: FocusEvent<HTMLElement>) => { if (event.currentTarget.matches(":focus-visible")) setOpened(true); }}
        onBlur={() => setOpened(false)}
        // Escape on the focused hint closes only the comparison, not the settings modal around it.
        onKeyDown={(event) => { if (event.key === "Escape" && opened) { event.stopPropagation(); setOpened(false); } }}>{copy.text}</span>
    </Popover.Target>
    <Popover.Dropdown className="delegation-compare" data-delegation-compare>
      {DELEGATION_LEVELS.map((value) => <div key={value} className="delegation-compare-row" data-current={value === level || undefined}>
        <code>{value}</code><span>{DELEGATION_COPY[value].text}</span>
      </div>)}
    </Popover.Dropdown>
  </Popover>;
}
