import { useTranslation } from "react-i18next";
import { CloseButton } from "@mantine/core";
import { IconTerminal2 } from "@tabler/icons-react";
import { useTerminalContext } from "./use-terminal-context.ts";

/** One shell's tab in the workspace dock: icon, the shell's label, close. Closing asks to end the shell (see
 * use-end-terminal); the machine is in the tooltip. */
export function TerminalTab({ name }: { name: string }) {
  const { t } = useTranslation();
  const { place, metadata, requestEnd } = useTerminalContext();
  const label = metadata[name]?.label || name;
  return <div className="pi-tab" data-kind="terminal" data-shell={name} data-owner={metadata[name]?.owner || "user"} title={place ? t("terminal.tab.title", { place, label }) : label}>
    <IconTerminal2 size={14} aria-hidden="true" />
    <span className="pi-tab-name">{label}</span>
    <CloseButton size="xs" className="pi-tab-close" data-action="close-tab" aria-label={t("terminal.tab.end", { label })} onPointerDown={(event) => event.preventDefault()} onKeyDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); event.preventDefault(); requestEnd(name); }} />
  </div>;
}
