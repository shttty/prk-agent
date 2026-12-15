import { useTranslation } from "react-i18next";
import type { MemoryDocumentData, MemoryLayer } from "./memory-types.ts";
import type { useMemoryListing } from "./use-memory-listing.ts";
import { useState } from "react";
import { Text } from "@mantine/core";
import { UnstyledButton } from "@mantine/core";
import { Collapse } from "@mantine/core";
import { IconChevronRight } from "@tabler/icons-react";
import MemoryDocument from "./MemoryDocument.tsx";

/**
 * Every document of one layer. Unscoped layers have one; instance layers fold one section per instance, with
 * `currentInstance` (the selected session's) open first.
 */
type MemoryDocumentsProps = { layer: MemoryLayer; documents: MemoryDocumentData[]; memory: ReturnType<typeof useMemoryListing>; currentInstance: string | undefined };

export default function MemoryDocuments({ layer, documents, memory, currentInstance }: MemoryDocumentsProps) {
  const { t } = useTranslation();
  return <div className="memory-documents" data-layer={layer.name} data-scope={layer.scope}>
    {layer.scope === "none"
      ? documents.map((document) => <MemoryDocument key={document.target} document={document} memory={memory} />)
      : documents.map((document) => <InstanceSection key={document.instance ?? document.target} document={document} memory={memory} initiallyOpen={document.instance === currentInstance || documents.length === 1} />)}
    {layer.scope !== "none" && documents.length === 0 ? <Text size="sm" c="dimmed" data-empty="true">{t("memorySettings.documents.empty")}</Text> : null}
  </div>;
}

function InstanceSection({ document, memory, initiallyOpen }: { document: MemoryDocumentData; memory: ReturnType<typeof useMemoryListing>; initiallyOpen: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(initiallyOpen);
  return <div className="memory-instance" data-instance-section={document.instance} data-open={String(open)}>
    <UnstyledButton className="memory-instance-head" data-action="toggle-memory-instance" aria-expanded={open} onClick={() => setOpen(!open)}>
      <IconChevronRight className="memory-instance-caret" size={14} stroke={2} aria-hidden="true" />
      <span className="memory-instance-name">{document.instance}</span>
      <span className="memory-instance-meta">{document.deleted ? t("memorySettings.documents.deleted", { count: document.entries.length }) : t("memorySettings.documents.entries", { count: document.entries.length })}</span>
    </UnstyledButton>
    <Collapse expanded={open}><div className="memory-instance-body"><MemoryDocument document={document} memory={memory} /></div></Collapse>
  </div>;
}
