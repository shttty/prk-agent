import { useTranslation } from "react-i18next";
import type { KeyboardEvent } from "react";
import type { CapabilityCatalog } from "../capabilities/capability-types.ts";
import { useCallback } from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@mantine/core";
import { DetailHeader } from "../list-page/DetailHeader.tsx";
import { DetailSheet } from "../list-page/DetailSheet.tsx";
import { DerivationCapabilitiesPanel } from "./DerivationCapabilitiesPanel.tsx";
import "../list-page/list-page.css";

type CapabilityOverridesProps = {
  id: string; scope: string; fallback: string; catalog: CapabilityCatalog | null; capabilities: Record<string, boolean>; disabled: boolean;
  onChange: (capabilities: Record<string, boolean>) => void;
};

/**
 * Summary row for the rarely edited tool, Skills and plugin overrides. The full list opens in a sheet over the settings
 * frame, so the form behind it keeps its unsaved draft.
 */
export function CapabilityOverrides({ id, scope, fallback, catalog, capabilities, disabled, onChange }: CapabilityOverridesProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [frame, setFrame] = useState<Element | null>(null);
  const rootRef = useCallback((node: HTMLDivElement | null) => setFrame(node?.closest(".mantine-Modal-content") ?? null), []);
  const viewRef = useRef<HTMLDivElement>(null);
  const count = Object.keys(capabilities).length;
  const summary = count ? t("subsessions.overrides.summary", { count }) : fallback;
  useEffect(() => {
    if (open) viewRef.current?.querySelector<HTMLElement>('[data-action="close-capabilities"]')?.focus();
  }, [open]);
  // Escape closes only the sheet; the settings modal behind it stays open.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    setOpen(false);
  };
  return <div ref={rootRef} className="subsession-field" data-field="capabilities" data-override-count={count}>
    <div className="subsession-field-label">
      <span>{t("subsessions.overrides.title")}</span>
      <span className="subsession-field-hint">{summary}</span>
    </div>
    <div className="subsession-field-control">
      <Button size="compact-sm" variant="default" data-action="open-capabilities" data-target={id} onClick={() => setOpen(true)}>{t("subsessions.overrides.edit")}</Button>
    </div>
    {frame ? createPortal(<DetailSheet open={open} onClose={() => setOpen(false)} closeAction="close-capabilities" className="settings-sheet subsession-cap-sheet" onKeyDown={onKeyDown}>
      <div ref={viewRef} className="subsession-cap-view">
        <DetailHeader title={t("subsessions.overrides.header")} meta={`${scope} · ${summary}`} onBack={() => setOpen(false)} backAction="close-capabilities">
          {count ? <Button size="compact-sm" variant="subtle" color="gray" data-action="reset-capabilities" disabled={disabled} onClick={() => onChange({})}>{t("subsessions.overrides.reset")}</Button> : null}
        </DetailHeader>
        <DerivationCapabilitiesPanel id={id} catalog={catalog} capabilities={capabilities} disabled={disabled} onChange={onChange} />
      </div>
    </DetailSheet>, frame) : null}
  </div>;
}
