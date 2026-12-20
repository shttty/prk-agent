import { useTranslation } from "react-i18next";
import { CloseButton } from "@mantine/core";
import { useEffect } from "react";
import { useEditorContext } from "../file-editor/use-editor-context.ts";
import { useDebugModePreference } from "../debug-tools/use-debug-mode-preference.ts";
import "../file-editor/file-editor.css";

export function PromptTab({ id }: { id: string }) {
  const { t } = useTranslation();
  const { closeTab } = useEditorContext();
  const [debug] = useDebugModePreference();
  // A tab restored from the saved layout outlives the switch: with debug mode off it closes itself.
  useEffect(() => { if (!debug) closeTab(id); }, [debug, closeTab, id]);
  return <div className="pi-tab" data-kind="prompt" title={t("prompt.tab.title")} onPointerUp={(event) => { if (event.button === 1) closeTab(id); }}>
    <span className="pi-tab-name">{t("prompt.tab.name")}</span>
    <CloseButton size="xs" className="pi-tab-close" data-action="close-tab" aria-label={t("prompt.tab.close")} onPointerDown={(event) => event.preventDefault()} onKeyDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); event.preventDefault(); closeTab(id); }} />
  </div>;
}
