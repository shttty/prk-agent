import type { ComponentProps } from "react";
import { IconChevronRight } from "@tabler/icons-react";
import { layout } from "../../shell/layout/layout-store.js";
import { useLayout } from "../../shell/layout/use-layout.js";
import { SectionTitle } from "./SectionTitle.tsx";
import { MonitorDetails } from "./MonitorDetails.tsx";
import { openMonitorBlocks } from "./open-monitor-blocks.ts";

const toggle = (name: string) => {
  const open = new Set(openMonitorBlocks(layout.get()));
  if (open.has(name)) open.delete(name);
  else open.add(name);
  layout.set({ monitorOpenBlocks: [...open].join(",") });
};

type FoldSectionProps = ComponentProps<"section"> & {
  name: string;
  title: string;
  summary: string;
  details: ComponentProps<typeof MonitorDetails>["rows"];
};

/** The open sections are shared by every session through `monitorOpenBlocks`. */
export function FoldSection({ name, title, summary, details, children, ...props }: FoldSectionProps) {
  const open = openMonitorBlocks(useLayout()).includes(name);
  return <section className="pi-monitor-section" data-monitor-fold={name} data-open={open ? "true" : "false"} {...props}>
    <SectionTitle flush={!open}>
      <MonitorDetails heading={title} rows={details}>
        <button type="button" className="pi-monitor-fold" data-action="toggle-monitor-fold" aria-expanded={open} onClick={() => toggle(name)}>
          <span className="pi-monitor-fold-title">{title}</span><span className="pi-monitor-summary">{summary}</span>
          <IconChevronRight className="pi-monitor-fold-icon" size={15} stroke={1.6} aria-hidden="true" />
        </button>
      </MonitorDetails>
    </SectionTitle>
    {open ? children : null}
  </section>;
}
