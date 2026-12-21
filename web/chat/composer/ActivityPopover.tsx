import type { ReactNode } from "react";
import { useState } from "react";
import { Popover, UnstyledButton } from "@mantine/core";
import { useBackToClose } from "../../design-system/overlay/use-back-to-close.ts";

type ActivityPopoverProps = {
  name: string; label: string; trigger: ReactNode;
  children: (close: (next: () => void) => void) => ReactNode;
  quoteNumber?: number;
  align?: "start" | "end";
};

export function ActivityPopover({ name, label, trigger, children, quoteNumber, align = "start" }: ActivityPopoverProps) {
  const [opened, setOpened] = useState(false);
  const close = () => setOpened(false);
  const navigate = useBackToClose(opened, close, true);
  const afterClose = (next: () => void) => {
    if (matchMedia("(width < 48em)").matches) navigate(next);
    else { close(); next(); }
  };
  return <Popover opened={opened} onChange={setOpened} position={align === "start" ? "top-start" : "top-end"}
    width={quoteNumber ? "min(21.5rem, calc(100vw - 46px))" : "min(23rem, calc(100vw - 1.5rem))"} withinPortal shadow="md" trapFocus returnFocus>
    <Popover.Target>
      <UnstyledButton type="button" className="pi-activity-trigger" data-quote-number={quoteNumber} data-action={quoteNumber ? "edit-reference" : `composer-${name}`}
        title={label} aria-label={label} aria-expanded={opened} aria-haspopup="dialog" onClick={() => setOpened(!opened)}
        onKeyDown={(event) => { if (event.key === "Escape" && opened) { event.stopPropagation(); close(); } }}>
        {trigger}
      </UnstyledButton>
    </Popover.Target>
    <Popover.Dropdown className="pi-activity-panel" data-panel={name} aria-label={label}>
      {opened && children(afterClose)}
    </Popover.Dropdown>
  </Popover>;
}
