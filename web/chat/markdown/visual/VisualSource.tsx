import { useTranslation } from "react-i18next";
import "./visual-source.css";
import { useContext, useState, type ReactNode } from "react";
import { Group, UnstyledButton } from "@mantine/core";
import { IconCode } from "@tabler/icons-react";
import { MarkdownRunning } from "./markdown-running.ts";

type VisualSourceProps = {
  pending: boolean;
  rendering?: boolean;
  label: string;
  children: ReactNode;
};

export function VisualSource({ pending, rendering, label, children }: VisualSourceProps) {
  const running = useContext(MarkdownRunning);
  if (!rendering && !(pending && running)) return children;
  return <PendingSource label={label}>{children}</PendingSource>;
}

function PendingSource({ label, children }: Pick<VisualSourceProps, "label" | "children">) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <Group className="pi-visual-pending" gap={10} wrap="nowrap" py={6} px={10} fz="sm">
        <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="var(--pi-accent)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 17L3 21L7 20L20 7L17 4Z M14 7L17 10 M10 21H21" />
        </svg>
        <span role="status">{label}</span>
        <UnstyledButton className="pi-visual-toggle" ml="auto" data-action="view-visual-source" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? t("markdown.source.collapse") : t("markdown.source.expand")}
          <IconCode size={14} aria-hidden />
        </UnstyledButton>
      </Group>
      {expanded ? children : null}
    </>
  );
}
